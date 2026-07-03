Add-Type -AssemblyName System.Drawing
$srcPath = "C:\Users\LOQ\.gemini\antigravity-cli\brain\b9224341-a028-42d3-8725-32510f8f7ce6\hactiq_app_icon_512_1783112464835.jpg"
$destDir = "E:\Hactiq\public\favicon"

if (!(Test-Path $srcPath)) {
    Write-Error "Source image not found at $srcPath"
    exit 1
}

$image = [System.Drawing.Image]::FromFile($srcPath)

# 1. Resize to 512x512 PNG
Write-Host "Creating 512x512 PNG..."
$bitmap512 = New-Object System.Drawing.Bitmap(512, 512)
$g512 = [System.Drawing.Graphics]::FromImage($bitmap512)
$g512.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g512.DrawImage($image, 0, 0, 512, 512)
$bitmap512.Save("$destDir\web-app-manifest-512x512.png", [System.Drawing.Imaging.ImageFormat]::Png)

# 2. Resize to 192x192 PNG
Write-Host "Creating 192x192 PNG..."
$bitmap192 = New-Object System.Drawing.Bitmap(192, 192)
$g192 = [System.Drawing.Graphics]::FromImage($bitmap192)
$g192.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g192.DrawImage($image, 0, 0, 192, 192)
$bitmap192.Save("$destDir\web-app-manifest-192x192.png", [System.Drawing.Imaging.ImageFormat]::Png)

# 3. Resize to 180x180 PNG (Apple touch icon)
Write-Host "Creating 180x180 Apple touch icon..."
$bitmapApple = New-Object System.Drawing.Bitmap(180, 180)
$gApple = [System.Drawing.Graphics]::FromImage($bitmapApple)
$gApple.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$gApple.DrawImage($image, 0, 0, 180, 180)
$bitmapApple.Save("$destDir\apple-touch-icon.png", [System.Drawing.Imaging.ImageFormat]::Png)

# Disposing resources
$g512.Dispose()
$bitmap512.Dispose()
$g192.Dispose()
$bitmap192.Dispose()
$gApple.Dispose()
$bitmapApple.Dispose()
$image.Dispose()

Write-Host "All icons generated and saved successfully!"
