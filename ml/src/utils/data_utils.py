import os
import io
import json
import random
from typing import Dict, Iterable, List, Optional, Tuple

import boto3
import ujson
from PIL import Image
from torch.utils.data import Dataset


def _open_image(path: str, s3_client: Optional[boto3.client] = None) -> Image.Image:
	if path.startswith("s3://"):
		assert s3_client is not None, "s3_client is required for s3 paths"
		bucket, key = path[5:].split("/", 1)
		obj = s3_client.get_object(Bucket=bucket, Key=key)
		return Image.open(io.BytesIO(obj['Body'].read())).convert("RGB")
	return Image.open(path).convert("RGB")


class PairwiseAestheticsDataset(Dataset):
	"""
	Dataset for pairwise preference: each item contains two image paths and a winner label (0 or 1).
	Input JSONL fields per line: {"image_a": "...", "image_b": "...", "winner": "A"|"B"}
	Optionally supports reason and a common image_root prefix.
	"""

	def __init__(self, pairs_jsonl_path: str, image_root: Optional[str] = None, transform=None, shuffle_pairs: bool = True, s3_client: Optional[boto3.client] = None):
		self.pairs: List[Dict] = []
		self.image_root = image_root
		self.transform = transform
		self.shuffle_pairs = shuffle_pairs
		self.s3_client = s3_client

		with (open(pairs_jsonl_path, 'r', encoding='utf-8') if not pairs_jsonl_path.startswith('s3://') else None) as f:
			if pairs_jsonl_path.startswith('s3://'):
				bucket, key = pairs_jsonl_path[5:].split('/', 1)
				s3 = s3_client or boto3.client('s3')
				obj = s3.get_object(Bucket=bucket, Key=key)
				for line in obj['Body'].iter_lines():
					if not line:
						continue
					self.pairs.append(ujson.loads(line))
			else:
				for line in f:
					self.pairs.append(ujson.loads(line))

	def __len__(self) -> int:
		return len(self.pairs)

	def _resolve(self, p: str) -> str:
		if self.image_root and not p.startswith('s3://') and not os.path.isabs(p):
			return os.path.join(self.image_root, p)
		return p

	def __getitem__(self, idx: int):
		rec = self.pairs[idx]
		img_a_path = self._resolve(rec['image_a'])
		img_b_path = self._resolve(rec['image_b'])
		winner = rec.get('winner', 'A')
		label = 0 if str(winner).upper().startswith('A') else 1

		img_a = _open_image(img_a_path, self.s3_client)
		img_b = _open_image(img_b_path, self.s3_client)

		if self.shuffle_pairs and random.random() < 0.5:
			img_a, img_b = img_b, img_a
			label = 1 - label

		if self.transform:
			img_a = self.transform(img_a)
			img_b = self.transform(img_b)

		return img_a, img_b, label


class ScoreAestheticsDataset(Dataset):
	"""
	Dataset for single-image aesthetics score regression.
	JSONL fields: {"image": "...", "score": float}
	"""

	def __init__(self, jsonl_path: str, image_root: Optional[str] = None, transform=None, s3_client: Optional[boto3.client] = None):
		self.items: List[Dict] = []
		self.image_root = image_root
		self.transform = transform
		self.s3_client = s3_client

		with (open(jsonl_path, 'r', encoding='utf-8') if not jsonl_path.startswith('s3://') else None) as f:
			if jsonl_path.startswith('s3://'):
				bucket, key = jsonl_path[5:].split('/', 1)
				s3 = s3_client or boto3.client('s3')
				obj = s3.get_object(Bucket=bucket, Key=key)
				for line in obj['Body'].iter_lines():
					if not line:
						continue
					self.items.append(ujson.loads(line))
			else:
				for line in f:
					self.items.append(ujson.loads(line))

	def __len__(self) -> int:
		return len(self.items)

	def _resolve(self, p: str) -> str:
		if self.image_root and not p.startswith('s3://') and not os.path.isabs(p):
			return os.path.join(self.image_root, p)
		return p

	def __getitem__(self, idx: int):
		rec = self.items[idx]
		img_path = self._resolve(rec['image'])
		score = float(rec['score'])
		img = _open_image(img_path, self.s3_client)
		if self.transform:
			img = self.transform(img)
		return img, score