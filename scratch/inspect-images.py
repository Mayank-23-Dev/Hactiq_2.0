from PIL import Image
import os

images = [
    "public/favicon/web-app-manifest-192x192.png",
    "public/favicon/web-app-manifest-512x512.png",
    "public/favicon/apple-touch-icon.png",
    "public/favicon-dark.png",
    "public/favicon.png"
]

for img_path in images:
    if os.path.exists(img_path):
        try:
            with Image.open(img_path) as img:
                print(f"File: {img_path}")
                print(f"  Format: {img.format}")
                print(f"  Size: {img.size}")
                print(f"  Mode: {img.mode}")
                # Check top-left pixel
                pixels = img.load()
                tl_pixel = pixels[0, 0]
                print(f"  Top-left pixel color/alpha: {tl_pixel}")
                # Check if it has transparency
                has_alpha = False
                if img.mode in ('RGBA', 'LA') or (img.mode == 'P' and 'transparency' in img.info):
                    has_alpha = True
                print(f"  Has alpha: {has_alpha}")
        except Exception as e:
            print(f"Error opening {img_path}: {e}")
    else:
        print(f"File not found: {img_path}")
