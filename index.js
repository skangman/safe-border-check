// index.js
import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
app.use(express.json());

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// เสิร์ฟไฟล์ static จากโฟลเดอร์ public
app.use(express.static(path.join(__dirname, "public")));

// ----------------- จุดอ้างอิงชายแดน (แนวเฝ้าระวัง 7 จังหวัด) -----------------
const BORDER_POINTS = [
  {
    name: "ด่านบ้านคลองลึก อ.อรัญประเทศ จ.สระแก้ว",
    lat: 13.68778,
    lng: 102.50611,
  },
  { name: "แนวชายแดน อ.บ้านกรวด จ.บุรีรัมย์", lat: 14.42, lng: 103.2 },
  { name: "ด่านช่องจอม อ.กาบเชิง จ.สุรินทร์", lat: 14.42, lng: 103.51 },
  { name: "ด่านช่องสะงำ จ.ศรีสะเกษ", lat: 14.4, lng: 104.73 },
  { name: "ต.โดมประดิษฐ์ อ.น้ำยืน จ.อุบลราชธานี", lat: 14.43, lng: 105.1 },
  { name: "แนวชายแดน จ.จันทบุรี", lat: 12.6, lng: 102.2 },
  { name: "ด่านบ้านหาดเล็ก จ.ตราด", lat: 11.75, lng: 102.9 },
];

// ----------------- จุดปะทะตามข่าว -----------------
const CONFLICT_POINTS = [
  { name: "ปราสาทตาควาย", lat: 14.42, lng: 103.48 },
  { name: "ปราสาทตาเมือนธม", lat: 14.33, lng: 103.59 },
  { name: "ภูผี", lat: 14.5, lng: 104.9 },
  { name: "ภูมะเขือ", lat: 14.51, lng: 104.92 },
  { name: "ช่องบก", lat: 14.63, lng: 104.8 },
  { name: "ช่องจอม", lat: 14.42, lng: 103.51 },
  { name: "ช่องอานม้า", lat: 14.42, lng: 104.65 },
  { name: "เขาพระวิหาร", lat: 14.39, lng: 104.68 },
  { name: "เขาสัตตะโสม", lat: 14.4, lng: 104.74 },
  { name: "อ.ตาพระยา", lat: 13.76, lng: 102.52 },
  { name: "อ.โคกสูง", lat: 13.73, lng: 102.48 },
  { name: "บ้านชำราก", lat: 12.17, lng: 102.57 },
];

// ----------------- helper: คำนวณระยะห่าง -----------------
function deg2rad(deg) {
  return (deg * Math.PI) / 180;
}

function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371; // km
  const dLat = deg2rad(lat2 - lat1);
  const dLng = deg2rad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) *
      Math.cos(deg2rad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// ----------------- helper: ประเมินความเสี่ยง -----------------
function evaluateRisk(distanceKm) {
  if (distanceKm <= 20) {
    return {
      level: "danger",
      message:
        "คุณอยู่ในระยะเสี่ยงสูงจากอาวุธ BM-21, RM-70 และปืนใหญ่อื่น ๆ (ควรติดตามประกาศทางการและเตรียมแผนอพยพฉุกเฉิน)",
    };
  }

  if (distanceKm <= 60) {
    return {
      level: "warning",
      message:
        "คุณอยู่ในแนวเฝ้าระวังผลกระทบจากชายแดน (ควรติดตามข่าวจากทางการอย่างใกล้ชิด)",
    };
  }

  return {
    level: "safe",
    message:
      "คุณอยู่นอกแนวเฝ้าระวังผลกระทบจากชายแดนตามข้อมูลตัวอย่างนี้ (แต่ควรติดตามข่าวจากหน่วยงานรัฐเสมอ)",
  };
}

// ----------------- API หลัก -----------------
app.post("/api/check-location", (req, res) => {
  const { lat, lng } = req.body || {};

  if (
    typeof lat !== "number" ||
    typeof lng !== "number" ||
    Number.isNaN(lat) ||
    Number.isNaN(lng)
  ) {
    return res.status(400).json({
      ok: false,
      error: "ต้องส่ง lat และ lng เป็นตัวเลข",
    });
  }

  // หา “จุดชายแดนที่ใกล้ที่สุด”
  let nearestBorder = null;
  let minBorderDist = Infinity;

  for (const p of BORDER_POINTS) {
    const d = haversineDistanceKm(lat, lng, p.lat, p.lng);
    if (d < minBorderDist) {
      minBorderDist = d;
      nearestBorder = p;
    }
  }

  // หา “จุดปะทะที่ใกล้ที่สุด”
  let nearestConflict = null;
  let minConflictDist = Infinity;

  for (const c of CONFLICT_POINTS) {
    const d = haversineDistanceKm(lat, lng, c.lat, c.lng);
    if (d < minConflictDist) {
      minConflictDist = d;
      nearestConflict = c;
    }
  }

  const borderRisk = evaluateRisk(minBorderDist);
  const conflictRisk = evaluateRisk(minConflictDist);

  return res.json({
    ok: true,
    border: {
      nearestBorder,
      distanceKm: minBorderDist,
      risk: borderRisk,
    },
    conflict: {
      nearestConflict,
      distanceKm: minConflictDist,
      risk: conflictRisk,
    },
  });
});

// ----------------- start server -----------------
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
