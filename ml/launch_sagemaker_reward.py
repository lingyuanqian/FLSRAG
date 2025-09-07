import os
from sagemaker.huggingface import HuggingFace
from sagemaker import get_execution_role


role = get_execution_role()

# Required: set your bucket and dataset paths before running
BUCKET = os.environ.get("BUCKET", "your-bucket")
REGION = os.environ.get("AWS_REGION", "us-east-1")

TRAIN_PAIRS = f"s3://{BUCKET}/datasets/train/pairs.jsonl"
VAL_PAIRS = f"s3://{BUCKET}/datasets/val/pairs.jsonl"
IMAGE_ROOT = f"s3://{BUCKET}/datasets/images"
CHECKPOINT_URI = f"s3://{BUCKET}/checkpoints/reward/run1"

hyperparameters = {
	"task": "reward",
	"model_name": "openai/clip-vit-large-patch14",
	"train_pairs": TRAIN_PAIRS,
	"val_pairs": VAL_PAIRS,
	"image_root": IMAGE_ROOT,
	"lr": 2e-4,
	"epochs": 2,
	"batch_size": 64,
	"grad_accum": 2,
	"warmup_ratio": 0.03,
	"img_size": 384,
	"num_workers": 4,
	"mixed_precision": "fp16",
	"out_dir": "/opt/ml/model",
	"save_steps": 500,
}

estimator = HuggingFace(
	role=role,
	instance_type="ml.g5.12xlarge",
	instance_count=2,
	transformers_version="4.41",
	pytorch_version="2.3",
	py_version="py310",
	spot_instance=True,
	max_wait=72000,
	max_run=43200,
	checkpoint_s3_uri=CHECKPOINT_URI,
	hyperparameters=hyperparameters,
	entry_point="train_reward.py",
	source_dir="src",
	environment={
		"AWS_REGION": REGION
	}
)

estimator.fit()