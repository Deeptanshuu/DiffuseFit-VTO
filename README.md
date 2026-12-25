# DiffuseFit

Pick a jacket, a tee or a shirt and drag the divider to compare two looks. To try a piece on your own photo, open the fitting room and connect the local IDM-VTON model.

[Run the lookbook](#run-the-lookbook) · [Connect the model](#connect-the-model) · [HTTP API](API_DOCUMENTATION.md)

<img src="docs/assets/lookbook.png" width="880" alt="DiffuseFit showing the red track jacket on a model, with three garment choices and a Compare button.">

The lookbook uses three AI illustrations made for the interface. They load instantly and were created separately from IDM-VTON. Only the fitting room runs inference.

## Run the lookbook

With [Bun](https://bun.sh/) installed, run these commands from the repository root.

```sh
cd nextjs-example
bun install --frozen-lockfile
bun run dev
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). Pick a garment and press **Compare**. Drag the line or use the arrow keys. The lookbook works without Python, a GPU or any model files.

For a static build, run `bun run build` in the same directory. Next.js writes the site to `out/`. Generating new images still requires the Python service.

## Connect the model

Keep the site open. From the repository root in a second terminal, use [Git LFS](https://git-lfs.com/) and [uv](https://docs.astral.sh/uv/) to set up Python and the four local checkpoints.

```sh
git lfs install --local
git lfs pull
git lfs fsck
uv venv --python 3.11
uv pip install -r requirements.txt
uv run python check_models.py
```

The check runs both parsing networks, OpenPose and DensePose on a sample portrait. It works on CPU and stops before downloading the diffusion model. If a checkpoint is only a few hundred bytes, it still contains an LFS pointer.

For generation, use a CUDA-capable NVIDIA host. The first run downloads [IDM-VTON](https://huggingface.co/yisol/IDM-VTON) and can take a while. Wait for the health endpoint to respond before generating.

```sh
uv run python app.py --api
```

Open **Fitting room**. Use a front-facing portrait with the full outfit in frame. The model works on a 3∶4 crop, so leave some space around the shoulders. Add a garment on a plain background, choose the garment type and press **Generate try-on**. Use **Compare** to inspect the change and **Save** to download the PNG.

The browser keeps selected files local until you generate. The default API listens on [127.0.0.1:7860](http://127.0.0.1:7860/api/health). The [API guide](API_DOCUMENTATION.md) covers running the model on a separate GPU machine.

## How a fitting works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/fitting-dark.jpg">
  <img src="docs/assets/fitting-light.jpg" width="880" alt="DiffuseFit IDM-VTON inference pipeline from a real RTX 6000 run: person and garment inputs, OpenPose/parsing/DensePose conditioning, 13-channel dual-UNet diffusion across 30 steps, and VAE decode.">
</picture>

OpenPose finds the joints. The parsing networks separate clothes from hair, skin and background. Together they define the area to redraw. DensePose supplies a body map so the diffusion model can follow the pose.

IDM-VTON draws at 768 × 1024. For portraits with a different aspect ratio, the app puts the generated crop back into the original frame. Check cuffs, hands and printed details closely. The image gives a visual impression and cannot predict size or physical fit.

## Development

| Check | Command |
| --- | --- |
| Frontend types and production build | `cd nextjs-example && bun run build && bun run check` |
| API contract with a test double | `uv run python -m unittest -v test_fitting_api` |
| Local checkpoint inference on CPU | `uv run python check_models.py` |
| Original Gradio interface, instead of the HTTP service | `uv run python app.py` |

The CPU checkpoint check and API tests do not exercise the final diffusion step. The experimental `--cpu` option uses float32 and requires substantial memory. Prefer CUDA for a full fitting.

Built on [IDM-VTON](https://github.com/yisol/IDM-VTON), [DensePose](https://github.com/facebookresearch/detectron2/tree/main/projects/DensePose), [OpenPose](https://github.com/CMU-Perceptual-Computing-Lab/openpose) and [Diffusers](https://github.com/huggingface/diffusers).
