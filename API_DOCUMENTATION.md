# DiffuseFit HTTP API

Run `uv run python app.py --api` from the repository root after [setting up the model](README.md#connect-the-model). The service binds to `127.0.0.1:7860`. The Gradio UI runs separately and uses its own event protocol.

### GET /api/health

```sh
curl --fail http://127.0.0.1:7860/api/health
```

The service starts after the model loads. A healthy response confirms that the process is listening. A successful fitting also depends on available GPU memory.

### POST /api/tryon

Send multipart form data. Both files must be readable JPG or PNG images, each up to 10 MiB and 24 megapixels with at least 32 pixels on each side.

```sh
curl --fail --show-error http://127.0.0.1:7860/api/tryon \
  -F 'imgs=@example/human/00035_00.jpg' \
  -F 'garm_img=@example/cloth/04469_00.jpg' \
  -F 'garment_category=upper_body' \
  -F 'denoise_steps=30' \
  -F 'seed=42' \
  --output fitting.png
```

| Field | Values | Default |
| --- | --- | --- |
| `imgs` | Portrait file | Required |
| `garm_img` | Garment file | Required |
| `prompt_text` | Styling notes, up to 500 characters | Empty |
| `garment_category` | `upper_body`, `lower_body`, `dresses` | `upper_body` |
| `arm_width` | `dc` for short sleeves, `hd` for long | `dc` |
| `denoise_steps` | Integer from 20 to 100 | 30 |
| `seed` | Integer from −1 to 2147483647 | −1 for random |

Success returns a single PNG with `Cache-Control: no-store`. Errors carry a JSON `detail` field. A 403 indicates an unrecognised browser origin, 409 means the model is busy, 413 means a file exceeds the limit, 422 indicates invalid input and 500 indicates a processing failure. Stopping the browser request does not interrupt inference already running on the server.

## Use a separate GPU machine

Run the Python service on that machine. Keep it on loopback and forward the port over an existing SSH connection. Replace `user@gpu-host` with your SSH destination.

```sh
ssh -N -L 7860:127.0.0.1:7860 user@gpu-host
```

The frontend defaults to `http://127.0.0.1:7860`. To change the destination, set `NEXT_PUBLIC_API_URL` before starting or building Next.js. The API allows the browser origins `http://127.0.0.1:3000` and `http://localhost:3000`. The service has no authentication. Keep it private.
