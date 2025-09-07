# Fashion Aesthetics Reward Model (FWRD-style)

This project trains a pairwise aesthetics reward model for fashion (FWRD style preferences). It includes:
- Reward model training on pairwise preferences (train_reward.py)
- Evaluation (eval_reward.py)
- Inference to score images (inference_reward.py)
- SageMaker launcher (launch_sagemaker_reward.py)

## Folder Structure
- `src/` code
- `requirements.txt` Python deps
- `README.md` quick guide

## Data Format on S3
- `s3://<bucket>/datasets/images/...` images
- Pairwise JSONL: `s3://<bucket>/datasets/{train,val,test}/pairs.jsonl`
  - One line per record: `{ "image_a": "pathA.jpg", "image_b": "pathB.jpg", "winner": "A" }`

## Quickstart (Local GPU)
1. Install deps
```bash
pip install -r ml/requirements.txt
```
2. Prepare data locally mirroring S3 structure or set absolute paths
3. Train (single GPU)
```bash
python ml/src/train_reward.py \
  --train_pairs /path/to/train/pairs.jsonl \
  --val_pairs /path/to/val/pairs.jsonl \
  --image_root /path/to/images \
  --model_name openai/clip-vit-large-patch14 \
  --epochs 2 --batch_size 32 --grad_accum 2 --img_size 384
```
4. Eval
```bash
python ml/src/eval_reward.py --weights /opt/ml/model/best.pt \
  --pairs /path/to/val/pairs.jsonl --image_root /path/to/images
```
5. Inference
```bash
python ml/src/inference_reward.py --weights /opt/ml/model/best.pt --image img1.jpg img2.jpg
```

## Train on SageMaker (Managed Spot)
1. Export env and set your bucket/region
```bash
export BUCKET=your-bucket
export AWS_REGION=us-east-1
```
2. Launch
```bash
python ml/launch_sagemaker_reward.py
```
3. Artifacts
- Checkpoints: `s3://$BUCKET/checkpoints/reward/run1/`
- Final weights (inside container output): `/opt/ml/model/best.pt`

## Tips
- Start with ViT-L/14; switch to SigLIP for better multi-domain robustness.
- For budget control, reduce `epochs` or increase `save_steps` and use Spot + checkpoints.