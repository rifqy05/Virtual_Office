param(
  [Parameter(Mandatory=$true)][string]$SheetA,
  [Parameter(Mandatory=$true)][string]$SheetB
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

# Compile fast C# BFS border flood-fill + anti-aliased alpha matting helper in-memory
$csharp = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class SpriteExtractor {
  public static Bitmap ExtractCell(Bitmap src, int col, int row, int cols, int rows, int outHeight) {
    int cellW = src.Width / cols;
    int cellH = src.Height / rows;
    int x0 = col * cellW;
    int y0 = row * cellH;
    // Slight inward trim (2%) to stay clean inside cell
    int padX = (int)(cellW * 0.02);
    int padY = (int)(cellH * 0.02);
    int w = cellW - padX * 2;
    int h = cellH - padY * 2;

    Bitmap cell = new Bitmap(w, h, PixelFormat.Format32bppArgb);
    using (Graphics g = Graphics.FromImage(cell)) {
      g.DrawImage(src, new Rectangle(0, 0, w, h), new Rectangle(x0 + padX, y0 + padY, w, h), GraphicsUnit.Pixel);
    }

    Rectangle rect = new Rectangle(0, 0, w, h);
    BitmapData data = cell.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
    int bytes = Math.Abs(data.Stride) * h;
    byte[] buf = new byte[bytes];
    Marshal.Copy(data.Scan0, buf, 0, bytes);
    int stride = data.Stride;

    // Sample background color from the 4 corners of the cell
    int[] corners = new int[] {
      0,
      (w - 1) * 4,
      (h - 1) * stride,
      (h - 1) * stride + (w - 1) * 4
    };
    double bgB = 0, bgG = 0, bgR = 0;
    foreach (int idx in corners) {
      bgB += buf[idx];
      bgG += buf[idx + 1];
      bgR += buf[idx + 2];
    }
    bgB /= 4.0; bgG /= 4.0; bgR /= 4.0;

    bool[] visited = new bool[w * h];
    bool[] isBg = new bool[w * h];
    Queue<int> q = new Queue<int>();

    Func<int, int, double> distToBg = (px, py) => {
      int idx = py * stride + px * 4;
      double db = buf[idx] - bgB;
      double dg = buf[idx + 1] - bgG;
      double dr = buf[idx + 2] - bgR;
      return Math.Sqrt(dr * dr + dg * dg + db * db);
    };

    // Seed BFS from all 4 borders
    double hardThresh = 38.0;
    for (int x = 0; x < w; x++) {
      int top = x;
      int bot = (h - 1) * w + x;
      if (distToBg(x, 0) < hardThresh) { visited[top] = true; q.Enqueue(top); }
      if (distToBg(x, h - 1) < hardThresh) { visited[bot] = true; q.Enqueue(bot); }
    }
    for (int y = 0; y < h; y++) {
      int left = y * w;
      int right = y * w + (w - 1);
      if (!visited[left] && distToBg(0, y) < hardThresh) { visited[left] = true; q.Enqueue(left); }
      if (!visited[right] && distToBg(w - 1, y) < hardThresh) { visited[right] = true; q.Enqueue(right); }
    }

    int[] dx = new int[] { 1, -1, 0, 0 };
    int[] dy = new int[] { 0, 0, 1, -1 };

    while (q.Count > 0) {
      int cur = q.Dequeue();
      int cx = cur % w;
      int cy = cur / w;
      isBg[cur] = true;
      for (int d = 0; d < 4; d++) {
        int nx = cx + dx[d];
        int ny = cy + dy[d];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        int nidx = ny * w + nx;
        if (visited[nidx]) continue;
        if (distToBg(nx, ny) < hardThresh) {
          visited[nidx] = true;
          q.Enqueue(nidx);
        }
      }
    }

    // Soft feathering along boundary pixels adjacent to background to eliminate white halo
    int minX = w, minY = h, maxX = 0, maxY = 0;
    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        int pi = y * w + x;
        int idx = y * stride + x * 4;
        if (isBg[pi]) {
          buf[idx + 3] = 0;
        } else {
          // Check if adjacent to background
          bool nearBg = false;
          for (int oy = -1; oy <= 1 && !nearBg; oy++) {
            for (int ox = -1; ox <= 1; ox++) {
              int nx = x + ox, ny = y + oy;
              if (nx >= 0 && ny >= 0 && nx < w && ny < h && isBg[ny * w + nx]) {
                nearBg = true; break;
              }
            }
          }
          if (nearBg) {
            double dist = distToBg(x, y);
            if (dist < 62.0) {
              double alphaRatio = Math.Max(0.0, Math.Min(1.0, (dist - 32.0) / 30.0));
              buf[idx + 3] = (byte)(alphaRatio * 255);
            }
          }
          if (buf[idx + 3] > 20) {
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
          }
        }
      }
    }

    Marshal.Copy(buf, 0, data.Scan0, bytes);
    cell.UnlockBits(data);

    if (maxX <= minX || maxY <= minY) return cell;

    // Trim tight around character with small 6px margin, scale cleanly preserving aspect ratio
    int margin = 6;
    int cropX = Math.Max(0, minX - margin);
    int cropY = Math.Max(0, minY - margin);
    int cropW = Math.Min(w - cropX, (maxX - minX + 1) + margin * 2);
    int cropH = Math.Min(h - cropY, (maxY - minY + 1) + margin * 2);

    double scale = (double)outHeight / (double)cropH;
    int outW = Math.Max(1, (int)Math.Round(cropW * scale));

    Bitmap result = new Bitmap(outW, outHeight, PixelFormat.Format32bppArgb);
    using (Graphics g = Graphics.FromImage(result)) {
      g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
      g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.HighQuality;
      g.PixelOffsetMode = System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;
      g.Clear(Color.Transparent);
      g.DrawImage(cell, new Rectangle(0, 0, outW, outHeight), new Rectangle(cropX, cropY, cropW, cropH), GraphicsUnit.Pixel);
    }
    cell.Dispose();
    return result;
  }
}
"@

Add-Type -TypeDefinition $csharp -ReferencedAssemblies System.Drawing

$outDir = 'D:\ai-studio-hq-app\public\assets\sprites'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$bmpA = [System.Drawing.Bitmap]::FromFile($SheetA)
$mapA = @(
  @{ col=0; row=0; name='raka.png'; h=280 },
  @{ col=1; row=0; name='nadia.png'; h=280 },
  @{ col=2; row=0; name='tiara.png'; h=280 },
  @{ col=0; row=1; name='bima.png'; h=280 },
  @{ col=1; row=1; name='kirana.png'; h=280 },
  @{ col=2; row=1; name='salsa.png'; h=280 }
)
foreach ($m in $mapA) {
  $sp = [SpriteExtractor]::ExtractCell($bmpA, $m.col, $m.row, 3, 2, $m.h)
  $p = Join-Path $outDir $m.name
  $sp.Save($p, [System.Drawing.Imaging.ImageFormat]::Png)
  Write-Host "Extracted $($m.name): $($sp.Width)x$($sp.Height)"
  $sp.Dispose()
}
$bmpA.Dispose()

$bmpB = [System.Drawing.Bitmap]::FromFile($SheetB)
$mapB = @(
  @{ col=0; row=0; name='fajar.png'; h=280 },
  @{ col=1; row=0; name='dimas.png'; h=280 },
  @{ col=2; row=0; name='ayu.png'; h=280 },
  @{ col=0; row=1; name='arif.png'; h=280 },
  @{ col=1; row=1; name='mochi.png'; h=190 },
  @{ col=2; row=1; name='kiro.png'; h=240 }
)
foreach ($m in $mapB) {
  $sp = [SpriteExtractor]::ExtractCell($bmpB, $m.col, $m.row, 3, 2, $m.h)
  $p = Join-Path $outDir $m.name
  $sp.Save($p, [System.Drawing.Imaging.ImageFormat]::Png)
  Write-Host "Extracted $($m.name): $($sp.Width)x$($sp.Height)"
  $sp.Dispose()
}
$bmpB.Dispose()
