// Polaroid-style postcard capture from the live Three.js canvas.
export function renderPostcardDataUrl(sourceCanvas, { themeName, slogan, subtitle }) {
  const w = 1320;
  const h = 920;
  const pad = 42;
  const bottom = 128;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  // Warm paper postcard frame.
  ctx.fillStyle = "#fbf7ee";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#dfd7c6";
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  // Fit source 3D canvas nicely with cover crop inside the frame window.
  const innerW = w - pad * 2;
  const innerH = h - pad - bottom;
  const sw = sourceCanvas.width || innerW;
  const sh = sourceCanvas.height || innerH;
  const scale = Math.max(innerW / sw, innerH / sh);
  const drawW = sw * scale;
  const drawH = sh * scale;
  const dx = pad + (innerW - drawW) * 0.5;
  const dy = pad + (innerH - drawH) * 0.5;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, pad, innerW, innerH, 14);
  ctx.clip();
  ctx.drawImage(sourceCanvas, dx, dy, drawW, drawH);
  ctx.restore();

  // Caption strip & postal stamp details.
  const footerY = pad + innerH + 46;
  ctx.fillStyle = "#243c42";
  ctx.font = '600 28px "Songti SC", Georgia, serif';
  ctx.fillText(subtitle || "宵瀚浮屿 · Coan's Isle", pad, footerY);

  ctx.fillStyle = "#486268";
  ctx.font = '18px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(slogan || "世界动荡，我不摇晃。STEADY IN A SHIFTING WORLD.", pad, footerY + 34);

  const today = new Date().toISOString().slice(0, 10);
  const stampText = `${themeName || "晨曦"} · ${today} · chenxiaohan.cn`;
  ctx.textAlign = "right";
  ctx.fillStyle = "#2f6054";
  ctx.font = "16px Georgia, serif";
  ctx.fillText(stampText, w - pad, footerY + 6);

  ctx.strokeStyle = "#2f6054";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(w - pad - 116, footerY - 34, 116, 22);
  ctx.font = "11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("COAN POST", w - pad - 58, footerY - 19);

  return canvas.toDataURL("image/png");
}

export function downloadDataUrl(url, filename) {
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
}
