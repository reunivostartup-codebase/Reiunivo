# Printing and downloading QR codes (Admin guide)

This guide covers the **Print / Download** popup in **Studio → Print Setup**. It lets you get the QR codes you
selected as a **PDF**, as **PNG** images, or as **JPEG** images.

---

## 1. Getting there

1. Open **Studio → QR Inventory**.
2. Tick the codes you want (for example, 30 codes) and send them to **Print Setup**.
3. In **Print Preview**, press the gold button:
   - **Print / Download** before you press *Auto Arrange*, or
   - **Print N pages** after *Auto Arrange* has placed the codes on sheets.
4. A popup opens titled **"Print or download 30 QRs"** (the number is how many codes you selected).

The popup has three numbered options. Pick one and press the gold button at the bottom.

---

## 2. Option 1: Download PDF

**What you get:** the full printed sheets, with your Design Studio layout (logo, "SCAN ME IF FOUND", alert message,
graphic), front and back sides, cut lines, bleed, margins, and the number of copies set for each size. This is the same
PDF as before. Nothing about it has changed.

**How it works**

1. Choose **1. Download PDF** and press **Open print / Save as PDF**.
2. If you have not pressed *Auto Arrange* yet, the app arranges the sheets for you first.
3. Your browser's print dialog opens. Set **Destination / Printer** to **Save as PDF** to download the file, or pick a
   real printer to print straight away.
4. For two-sided products, print double-sided and flip on the long edge, so each back lands behind its front.

Sheet size, orientation, margin, gap, bleed, cut lines and copies all come from the Print Setup settings on the page.

---

## 3. Option 2: Download in PNG

**What you get:** a **.zip folder** with **one square PNG image for each selected code**. Each image is a plain
black-and-white QR on a white background, so you can use it to build your own file in Canva, Photoshop, Word,
Illustrator and similar tools.

**How it works**

1. Choose **2. Download in PNG**.
2. Pick the **size of each QR image**:
   - **1 × 1 in**, **2 × 2 in**, **3 × 3 in** or **4 × 4 in**, or
   - **Custom**: type any size from **0.5 to 10 inches** (for example 2.5). The image is always square.
3. Leave **"Print the code (e.g. RV-K7M2QXP) under each QR"** ticked to print the 10-character code under the QR, the
   same way it appears on the stickers. Untick it if you want the QR on its own.
4. The popup tells you exactly what you will get, for example:
   *"You'll get a .zip with 30 PNG files, each 2 × 2 in (600 × 600 px at 300 DPI), named after its code."*
5. Press **Download 30 PNGs (.zip)**. The popup counts up while it works ("Making image 12 of 30…"). When it
   finishes, the zip downloads and the popup closes.

**Example:** you select 30 QRs and choose 2 × 2 in. You get `reunivo-qrs_30x_2x2in_png.zip`, which holds 30 files
such as `RV-K7M2QXP_2x2in.png`, `RV-ABCDEFG_2x2in.png` and so on.

---

## 4. Option 3: Download in JPEG

This works exactly like PNG, with the same sizes, the same code option and one image per code in a zip. The only
difference is that the files are `.jpg`. Use JPEG only when a tool or print shop asks for it. **PNG is the better
choice for QR codes** because it keeps the edges perfectly sharp.

Example zip name: `reunivo-qrs_30x_2x2in_jpg.zip`.

---

## 5. Details worth knowing

| Topic | How it works |
|---|---|
| **Print quality** | Images are made at **300 DPI** (1 in = 300 px, 2 in = 600 px, 4 in = 1200 px). The DPI is saved inside each file, so the image prints at the size you chose when you print it at 100%. |
| **What the QR opens** | The same link as on the printed stickers: the tag's short link (`<your site>/s/K7M2QXP`). Older tags without a short code use the `?qrId=RV-…` link. Scanning the PNG/JPEG behaves exactly like scanning a sticker. |
| **Your website address** | The link uses `VITE_PUBLIC_URL`. Set it to your real domain (for example `https://reunivo.app`) before you download. Otherwise QRs made while running on `localhost` will point at `localhost`. The PDF works the same way. |
| **Copies** | The **copies** setting in Print Setup applies to the **PDF only**. PNG/JPEG give **one image per code**. You can duplicate images yourself in your own file. |
| **Design** | PNG/JPEG contain **only the QR** (and the code, if ticked). They do not include the Design Studio artwork (logo, waves, alert message). Use the PDF if you want the full designed sticker. |
| **Quiet zone** | Each image has a white border around the QR (about 6% of the width). Don't crop it off, because scanners need it. |
| **Where it runs** | Everything is made in your browser. Nothing is uploaded, and the server is not involved. Large batches (hundreds of codes, or large sizes) take a few seconds. Keep the popup open until the download starts. |
| **Closing the popup** | Press **Cancel**, press Esc or click outside it. You can't close it while the zip is being made. |

---

## 6. Quick reference

| You want… | Choose | You get |
|---|---|---|
| Ready-to-cut stickers with the design | 1. Download PDF | Print dialog → Save as PDF (all sheets) |
| Plain QR images to design your own file | 2. Download in PNG + size | `.zip` with one PNG per code |
| The same, for tools that only accept JPEG | 3. Download in JPEG + size | `.zip` with one JPG per code |

---

## 7. For developers

- Popup: `frontend/src/pages/studio/print/ExportModal.js`, opened from `PrintPreview.js`.
- Image making: `frontend/src/utils/qrImage.js`. It draws the QR SVG (`qrcode.react`) onto a canvas, adds the code
  text, and writes the 300 DPI value into the file (PNG `pHYs` chunk / JPEG JFIF header).
- Zip: `frontend/src/utils/zip.js`. This is a small built-in zip writer that stores files without compression, so no
  new npm package is needed.
- Text: `studio.export.*` in `frontend/src/i18n/reunivo.json`. Styles: `.export-*` in `frontend/src/styles/global.css`.
- No backend changes.
