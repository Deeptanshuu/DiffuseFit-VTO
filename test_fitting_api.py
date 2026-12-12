import unittest
from io import BytesIO
from unittest.mock import Mock

from fastapi.testclient import TestClient
from PIL import Image

from fitting_api import create_api


def photo(colour):
    stream = BytesIO()
    Image.new("RGB", (48, 64), colour).save(stream, "PNG")
    return ("input.png", stream.getvalue(), "image/png")


class FittingTests(unittest.TestCase):
    def setUp(self):
        self.generate = Mock(return_value=(Image.new("RGB", (48, 64), "blue"), None))
        self.client = TestClient(create_api(self.generate))
        self.files = {"imgs": photo("red"), "garm_img": photo("white")}

    def test_upload_and_download(self):
        response = self.client.post("/api/tryon", files=self.files, data={
            "prompt_text": "denim", "seed": 0, "denoise_steps": 40,
            "garment_category": "dresses", "arm_width": "hd",
        }, headers={"Origin": "http://127.0.0.1:3000"})
        self.assertEqual(response.status_code, 200, response.text[:100])
        self.assertEqual(response.headers["access-control-allow-origin"], "http://127.0.0.1:3000")
        self.assertEqual(response.headers["content-type"], "image/png")
        self.assertEqual(response.headers["cache-control"], "no-store")
        self.assertEqual(Image.open(BytesIO(response.content)).getpixel((0, 0)), (0, 0, 255))
        person, garment, *options = self.generate.call_args.args
        self.assertEqual(person.getpixel((0, 0)), (255, 0, 0))
        self.assertEqual(garment.getpixel((0, 0)), (255, 255, 255))
        self.assertEqual(options, ["denim", 40, 0, "dresses", "hd"])

    def test_rejects_invalid_requests_before_inference(self):
        for data in [{"denoise_steps": 0}, {"seed": -2}, {"garment_category": "hat"}]:
            self.assertEqual(self.client.post("/api/tryon", files=self.files, data=data).status_code, 422)
        self.assertEqual(self.client.post("/api/tryon", files=self.files,
                                          headers={"Origin": "https://example.com"}).status_code, 403)
        for payload, code in [(b"invalid", 422), (b"x" * (10 * 1024 * 1024 + 1), 413)]:
            files = {**self.files, "imgs": ("fake.png", payload)}
            self.assertEqual(self.client.post("/api/tryon", files=files).status_code, code)
        self.generate.assert_not_called()

    def test_recovers_after_inference_error(self):
        self.generate.side_effect = RuntimeError("internal detail")
        with self.assertLogs(level="ERROR"):
            error = self.client.post("/api/tryon", files=self.files)
        self.assertEqual(error.status_code, 500)
        self.assertNotIn("internal detail", error.text)
        self.generate.side_effect = None
        self.assertEqual(self.client.post("/api/tryon", files=self.files).status_code, 200)
