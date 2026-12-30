/** A certificate, drawn as a picture so that it can be saved and printed. */
import { useEffect, useRef } from "react";
import { Download } from "lucide-react";

import { getLang, pick } from "../../i18n";
import { examOf } from "../exams";
import { clock, type Certificate, type Grade } from "../store";

export const GRADE_NAME: Record<Grade, { vi: string; en: string }> = {
  bronze: { vi: "Hạng Đồng", en: "Bronze" },
  silver: { vi: "Hạng Bạc", en: "Silver" },
  gold: { vi: "Hạng Vàng", en: "Gold" },
};
export const GRADE_TINT: Record<Grade, string> = { bronze: "#b9783f", silver: "#b9c0c9", gold: "#e9c04a" };

const WIDTH = 1400;
const HEIGHT = 990;

function draw(canvas: HTMLCanvasElement, certificate: Certificate): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const exam = examOf(certificate.exam);
  const vi = getLang() === "vi";
  const tint = GRADE_TINT[certificate.grade];
  const paper = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  paper.addColorStop(0, "#f6ecd2");
  paper.addColorStop(1, "#e6d3a6");
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.strokeStyle = "#6b4a1e";
  ctx.lineWidth = 10;
  ctx.strokeRect(34, 34, WIDTH - 68, HEIGHT - 68);
  ctx.lineWidth = 2;
  ctx.strokeRect(54, 54, WIDTH - 108, HEIGHT - 108);

  // A little cube in each corner, in the six colours.
  const colours = ["#f5f4ee", "#c9242c", "#1f9d4b", "#f3d31d", "#f07c1c", "#2160d3"];
  for (const [x, y] of [[86, 86], [WIDTH - 86 - 66, 86], [86, HEIGHT - 86 - 66], [WIDTH - 86 - 66, HEIGHT - 86 - 66]]) {
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        ctx.fillStyle = colours[(row * 3 + col + x + y) % 6];
        ctx.fillRect(x + col * 22, y + row * 22, 20, 20);
      }
    }
  }

  const text = (words: string, y: number, font: string, colour = "#3a2a12"): void => {
    ctx.font = font;
    ctx.fillStyle = colour;
    ctx.textAlign = "center";
    ctx.fillText(words, WIDTH / 2, y);
  };
  text(vi ? "TRƯỜNG RUBIK · KHỐI VUÔNG CHIẾN BINH" : "CUBE SCHOOL · CUBE WARRIORS", 170, '600 30px "Cormorant SC", Georgia, serif', "#6b4a1e");
  text(vi ? "CHỨNG CHỈ" : "CERTIFICATE", 280, '700 96px "Cormorant SC", Georgia, serif');
  text(vi ? "Chứng nhận" : "This certifies that", 360, 'italic 34px "Crimson Pro", Georgia, serif', "#5b4423");
  text(certificate.name || "—", 460, '700 84px "Cormorant SC", Georgia, serif', "#2a1c0b");
  ctx.beginPath();
  ctx.moveTo(WIDTH / 2 - 330, 486);
  ctx.lineTo(WIDTH / 2 + 330, 486);
  ctx.strokeStyle = "#6b4a1e";
  ctx.lineWidth = 2;
  ctx.stroke();
  text(vi ? "đã thi đỗ" : "has passed the", 548, 'italic 34px "Crimson Pro", Georgia, serif', "#5b4423");
  text(exam.title[vi ? "vi" : "en"], 620, '700 56px "Cormorant SC", Georgia, serif');
  text(exam.about[vi ? "vi" : "en"], 668, 'italic 28px "Crimson Pro", Georgia, serif', "#5b4423");

  // The seal.
  ctx.beginPath();
  ctx.arc(WIDTH / 2, 790, 74, 0, Math.PI * 2);
  ctx.fillStyle = tint;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#5a3d14";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(WIDTH / 2, 790, 60, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.stroke();
  const [first, ...rest] = GRADE_NAME[certificate.grade][vi ? "vi" : "en"].toUpperCase().split(" ");
  // Two short lines fit the seal where one long one would not.
  if (rest.length > 0) {
    text(first, 785, '700 24px "Cormorant SC", Georgia, serif', "#2a1c0b");
    text(rest.join(" "), 815, '700 26px "Cormorant SC", Georgia, serif', "#2a1c0b");
  } else {
    text(first, 800, '700 26px "Cormorant SC", Georgia, serif', "#2a1c0b");
  }

  ctx.textAlign = "left";
  ctx.font = '28px "Crimson Pro", Georgia, serif';
  ctx.fillStyle = "#3a2a12";
  ctx.fillText(`${vi ? "Thời gian giải" : "Time of the solve"}: ${clock(certificate.ms)}`, 190, 800);
  ctx.textAlign = "right";
  const date = new Date(certificate.date);
  ctx.fillText(`${vi ? "Ngày" : "Date"}: ${Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(vi ? "vi-VN" : "en-GB")}`, WIDTH - 190, 800);
}

export function CertificateCard({ certificate }: { certificate: Certificate }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const paint = (): void => void (canvas.current && draw(canvas.current, certificate));
    paint();
    // The lettering needs its fonts; draw again once they are in.
    void document.fonts?.ready.then(paint);
  }, [certificate]);

  const save = (): void => {
    canvas.current?.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `chung-chi-${certificate.exam}-${certificate.grade}.png`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    }, "image/png");
  };

  return (
    <div data-testid="cube-certificate" data-exam={certificate.exam} data-grade={certificate.grade}>
      <canvas ref={canvas} width={WIDTH} height={HEIGHT} className="w-full rounded-md shadow-[0_8px_30px_rgba(0,0,0,0.5)]" />
      <button type="button" className="mc-btn mx-auto mt-3 flex items-center gap-2" data-testid="certificate-save" onClick={save}>
        <Download size={15} /> {pick({ vi: "Lưu ảnh chứng chỉ", en: "Save the certificate as a picture" })}
      </button>
    </div>
  );
}
