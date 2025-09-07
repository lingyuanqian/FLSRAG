import argparse
import os
from typing import List

import torch
from PIL import Image
from torchvision import transforms
from transformers import AutoImageProcessor

from train_reward import RewardModel


def load_image(path: str) -> Image.Image:
	return Image.open(path).convert("RGB")


def main():
	parser = argparse.ArgumentParser()
	parser.add_argument("--model_name", type=str, default="openai/clip-vit-large-patch14")
	parser.add_argument("--weights", type=str, required=True)
	parser.add_argument("--image", type=str, nargs='+', required=True)
	parser.add_argument("--img_size", type=int, default=384)
	args = parser.parse_args()

	device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
	processor = AutoImageProcessor.from_pretrained(args.model_name, trust_remote_code=True)
	model = RewardModel(args.model_name)
	state = torch.load(args.weights, map_location="cpu")
	model.load_state_dict(state, strict=False)
	model.to(device)
	model.eval()

	aug = transforms.Compose([
		transforms.Resize((args.img_size, args.img_size)),
		transforms.ToTensor(),
		transforms.Normalize(mean=processor.image_mean, std=processor.image_std)
	])

	with torch.no_grad():
		for p in args.image:
			img = aug(load_image(p)).unsqueeze(0).to(device)
			score = model(img).item()
			print(f"{p}\t{score:.4f}")


if __name__ == "__main__":
	main()