import argparse
import os
from typing import Dict

import torch
from torch.utils.data import DataLoader
from torchvision import transforms
from transformers import AutoImageProcessor

from utils.data_utils import PairwiseAestheticsDataset
from train_reward import RewardModel


def evaluate(model: RewardModel, loader: DataLoader, device: torch.device) -> Dict:
	model.eval()
	n_total = 0
	n_correct = 0
	with torch.no_grad():
		for batch in loader:
			img_a, img_b, label = batch
			img_a = img_a.to(device, non_blocking=True)
			img_b = img_b.to(device, non_blocking=True)
			label = label.to(device)
			score_a = model(img_a)
			score_b = model(img_b)
			pred = (score_b > score_a).long()
			n_correct += (pred == label).sum().item()
			n_total += label.numel()
	acc = n_correct / max(1, n_total)
	return {"pairwise_acc": acc, "n": n_total}


def main():
	parser = argparse.ArgumentParser()
	parser.add_argument("--model_name", type=str, default="openai/clip-vit-large-patch14")
	parser.add_argument("--weights", type=str, required=True)
	parser.add_argument("--pairs", type=str, required=True)
	parser.add_argument("--image_root", type=str, default=None)
	parser.add_argument("--img_size", type=int, default=384)
	parser.add_argument("--batch_size", type=int, default=64)
	parser.add_argument("--num_workers", type=int, default=4)
	args = parser.parse_args()

	device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
	processor = AutoImageProcessor.from_pretrained(args.model_name, trust_remote_code=True)
	model = RewardModel(args.model_name)
	state = torch.load(args.weights, map_location="cpu")
	model.load_state_dict(state, strict=False)
	model.to(device)

	aug = transforms.Compose([
		transforms.Resize((args.img_size, args.img_size)),
		transforms.ToTensor(),
		transforms.Normalize(mean=processor.image_mean, std=processor.image_std)
	])
	val_ds = PairwiseAestheticsDataset(args.pairs, args.image_root, transform=aug, shuffle_pairs=False)
	val_loader = DataLoader(val_ds, batch_size=args.batch_size, shuffle=False, num_workers=args.num_workers, pin_memory=True)

	metrics = evaluate(model, val_loader, device)
	print(metrics)


if __name__ == "__main__":
	main()