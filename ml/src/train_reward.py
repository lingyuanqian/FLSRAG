import argparse
import json
import math
import os
from dataclasses import dataclass
from typing import Dict, Optional, Tuple

import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.utils.data import DataLoader
from torchvision import transforms
from transformers import AutoImageProcessor, AutoModel
from transformers import get_cosine_schedule_with_warmup

from utils.data_utils import PairwiseAestheticsDataset, ScoreAestheticsDataset


class MLPHead(nn.Module):
	def __init__(self, in_dim: int, hidden_dim: int = 1024):
		super().__init__()
		self.fc1 = nn.Linear(in_dim, hidden_dim)
		self.fc2 = nn.Linear(hidden_dim, 1)

	def forward(self, x: torch.Tensor) -> torch.Tensor:
		x = F.silu(self.fc1(x))
		return self.fc2(x).squeeze(-1)


class RewardModel(nn.Module):
	def __init__(self, backbone_name: str, proj_hidden: int = 1024):
		super().__init__()
		self.backbone = AutoModel.from_pretrained(backbone_name, trust_remote_code=True)
		feat_dim = getattr(self.backbone, 'vision_model', None)
		if feat_dim is not None and hasattr(self.backbone.vision_model, 'config'):
			# ViT-like
			hidden_size = self.backbone.vision_model.config.hidden_size
			self.pool = nn.Identity()
			self.feat_dim = hidden_size
		else:
			# Fallback for generic backbones with pooled_output
			self.pool = nn.Identity()
			self.feat_dim = self.backbone.config.hidden_size if hasattr(self.backbone, 'config') else 1024
		self.head = MLPHead(self.feat_dim, proj_hidden)

	def encode(self, pixel_values: torch.Tensor) -> torch.Tensor:
		outputs = self.backbone(pixel_values=pixel_values)
		# Try pooled_output then last_hidden_state[CLS]
		if hasattr(outputs, 'pooler_output') and outputs.pooler_output is not None:
			feat = outputs.pooler_output
		else:
			last = outputs.last_hidden_state
			feat = last[:, 0]
		return feat

	def forward(self, pixel_values: torch.Tensor) -> torch.Tensor:
		return self.head(self.encode(pixel_values))


def bradley_terry_loss(scores_a: torch.Tensor, scores_b: torch.Tensor, label: torch.Tensor) -> torch.Tensor:
	# label: 0 -> A preferred, 1 -> B preferred
	logits = scores_a - scores_b
	# If label == 1 (B preferred), invert
	logits = torch.where(label == 0, logits, -logits)
	return F.binary_cross_entropy_with_logits(logits, torch.ones_like(logits))


@dataclass
class TrainConfig:
	model_name: str
	train_pairs: str
	val_pairs: Optional[str]
	image_root: Optional[str]
	lr: float
	epochs: int
	batch_size: int
	grad_accum: int
	warmup_ratio: float
	img_size: int
	num_workers: int
	mixed_precision: str
	out_dir: str
	s3_checkpoint: Optional[str]


def create_dataloaders(cfg: TrainConfig, processor) -> Tuple[DataLoader, Optional[DataLoader]]:
	aug_train = transforms.Compose([
		transforms.Resize((cfg.img_size, cfg.img_size)),
		transforms.ToTensor(),
		transforms.Normalize(mean=processor.image_mean, std=processor.image_std)
	])
	aug_val = transforms.Compose([
		transforms.Resize((cfg.img_size, cfg.img_size)),
		transforms.ToTensor(),
		transforms.Normalize(mean=processor.image_mean, std=processor.image_std)
	])

	train_ds = PairwiseAestheticsDataset(cfg.train_pairs, cfg.image_root, transform=aug_train)
	train_loader = DataLoader(train_ds, batch_size=cfg.batch_size, shuffle=True, num_workers=cfg.num_workers, pin_memory=True)

	val_loader = None
	if cfg.val_pairs:
		val_ds = PairwiseAestheticsDataset(cfg.val_pairs, cfg.image_root, transform=aug_val, shuffle_pairs=False)
		val_loader = DataLoader(val_ds, batch_size=cfg.batch_size, shuffle=False, num_workers=cfg.num_workers, pin_memory=True)

	return train_loader, val_loader


def evaluate(model: RewardModel, loader: DataLoader, device: torch.device, scaler: Optional[torch.cuda.amp.GradScaler], processor) -> Dict:
	model.eval()
	n_total = 0
	n_correct = 0
	with torch.no_grad():
		for batch in loader:
			img_a, img_b, label = batch
			img_a = img_a.to(device, non_blocking=True)
			img_b = img_b.to(device, non_blocking=True)
			label = label.to(device)
			with torch.cuda.amp.autocast(enabled=scaler is not None):
				score_a = model(img_a)
				score_b = model(img_b)
				pred = (score_b > score_a).long()
				n_correct += (pred == label).sum().item()
			n_total += label.numel()
	acc = n_correct / max(1, n_total)
	return {"pairwise_acc": acc, "n": n_total}


def save_checkpoint(model: RewardModel, optimizer, scheduler, scaler, step: int, out_dir: str):
	os.makedirs(out_dir, exist_ok=True)
	state = {
		"model": model.state_dict(),
		"optimizer": optimizer.state_dict(),
		"scheduler": scheduler.state_dict() if scheduler is not None else None,
		"scaler": scaler.state_dict() if scaler is not None else None,
		"step": step,
	}
	torch.save(state, os.path.join(out_dir, f"checkpoint-{step}.pt"))


def main():
	parser = argparse.ArgumentParser()
	parser.add_argument("--task", type=str, default="reward")
	parser.add_argument("--model_name", type=str, default="openai/clip-vit-large-patch14")
	parser.add_argument("--train_pairs", type=str, required=True)
	parser.add_argument("--val_pairs", type=str, default=None)
	parser.add_argument("--image_root", type=str, default=None)
	parser.add_argument("--lr", type=float, default=2e-4)
	parser.add_argument("--epochs", type=int, default=2)
	parser.add_argument("--batch_size", type=int, default=64)
	parser.add_argument("--grad_accum", type=int, default=2)
	parser.add_argument("--warmup_ratio", type=float, default=0.03)
	parser.add_argument("--img_size", type=int, default=384)
	parser.add_argument("--num_workers", type=int, default=4)
	parser.add_argument("--mixed_precision", type=str, default="fp16")
	parser.add_argument("--out_dir", type=str, default="/opt/ml/model")
	parser.add_argument("--save_steps", type=int, default=500)
	args = parser.parse_args()

	cfg = TrainConfig(
		model_name=args.model_name,
		train_pairs=args.train_pairs,
		val_pairs=args.val_pairs,
		image_root=args.image_root,
		lr=args.lr,
		epochs=args.epochs,
		batch_size=args.batch_size,
		grad_accum=args.grad_accum,
		warmup_ratio=args.warmup_ratio,
		img_size=args.img_size,
		num_workers=args.num_workers,
		mixed_precision=args.mixed_precision,
		out_dir=args.out_dir,
		s3_checkpoint=None,
	)

	device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
	processor = AutoImageProcessor.from_pretrained(cfg.model_name, trust_remote_code=True)
	model = RewardModel(cfg.model_name).to(device)

	optimizer = torch.optim.AdamW(model.parameters(), lr=cfg.lr, weight_decay=0.01)
	train_loader, val_loader = create_dataloaders(cfg, processor)
	t_total = math.ceil(len(train_loader) / cfg.grad_accum) * cfg.epochs
	warmup_steps = int(t_total * cfg.warmup_ratio)
	scheduler = get_cosine_schedule_with_warmup(optimizer, warmup_steps, t_total)
	scaler = torch.cuda.amp.GradScaler(enabled=(cfg.mixed_precision == "fp16"))

	global_step = 0
	best_val = -1.0
	os.makedirs(cfg.out_dir, exist_ok=True)

	for epoch in range(cfg.epochs):
		model.train()
		for batch in train_loader:
			img_a, img_b, label = batch
			img_a = img_a.to(device, non_blocking=True)
			img_b = img_b.to(device, non_blocking=True)
			label = label.to(device)
			with torch.cuda.amp.autocast(enabled=scaler.is_enabled()):
				score_a = model(img_a)
				score_b = model(img_b)
				loss = bradley_terry_loss(score_a, score_b, label)
			loss = loss / cfg.grad_accum
			scaler.scale(loss).backward()
			if (global_step + 1) % cfg.grad_accum == 0:
				scaler.unscale_(optimizer)
				torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
				scaler.step(optimizer)
				scaler.update()
				optimizer.zero_grad(set_to_none=True)
				scheduler.step()
			if (global_step + 1) % args.save_steps == 0:
				save_checkpoint(model, optimizer, scheduler, scaler, global_step + 1, cfg.out_dir)
			global_step += 1

		# Validation
		if val_loader is not None:
			metrics = evaluate(model, val_loader, device, scaler, processor)
			val_acc = metrics["pairwise_acc"]
			if val_acc > best_val:
				best_val = val_acc
				torch.save(model.state_dict(), os.path.join(cfg.out_dir, "best.pt"))

	# Save final
	torch.save(model.state_dict(), os.path.join(cfg.out_dir, "last.pt"))


if __name__ == "__main__":
	main()