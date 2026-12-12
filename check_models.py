"""Run all four local preprocessing checkpoints without downloading IDM-VTON."""

import os

# Keep both the model and its inputs on CPU, including on CUDA hosts.
os.environ["CUDA_VISIBLE_DEVICES"] = ""

import numpy as np
from PIL import Image

import apply_net
from preprocess.humanparsing.run_parsing import Parsing
from preprocess.openpose.run_openpose import OpenPose
from utils_mask import get_mask_location


def main():
    image = Image.open("example/human/00035_00.jpg").convert("RGB").resize((384, 512))
    parts, _ = Parsing(0)(image)
    pose = OpenPose(0)(image)
    mask, _ = get_mask_location("hd", "upper_body", parts, pose)
    if len(pose["pose_keypoints_2d"]) != 18 or not mask.getbbox():
        raise RuntimeError("Could not locate the upper body in the sample photo.")

    args = apply_net.create_argument_parser().parse_args([
        "show", "configs/densepose_rcnn_R_50_FPN_s1x.yaml",
        "ckpt/densepose/model_final_162be9.pkl", "dp_segm", "-v",
        "--opts", "MODEL.DEVICE", "cpu",
    ])
    dense = args.func(args, np.asarray(image)[:, :, ::-1].copy())
    if dense.shape != (512, 384, 3) or not dense.any():
        raise RuntimeError("DensePose returned an empty or unexpected pose map.")
    print("Preprocessing passed. Found 18 keypoints, a garment mask and a DensePose map.")


if __name__ == "__main__":
    main()
