// index.js
import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
app.use(express.json());

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ให้เสิร์ฟไฟล์ index.html จากโฟลเดอร์ public
app.use(express.static(path.join(__dirname, "public")));

// ----------------- จุดอ้างอิงชายแดน (แนวเฝ้าระวัง 7 จังหวัด) -----------------
const BORDER_POINTS = [
  // สระแก้ว – ด่านบ้านคลองลึก อ.อรัญประเทศ
  {
    name: "ด่านบ้านคลองลึก อ.อรัญประเทศ จ.สระแก้ว",
    lat: 13.68778,
    lng: 102.50611,
  },

  // บุรีรัมย์ – โซนบ้านกรวดใกล้แนวเขตแดน
  { name: "แนวชายแดน อ.บ้านกรวด จ.บุรีรัมย์", lat: 14.42, lng: 103.2 },

  // สุรินทร์ – ช่องจอม / ด่าน ต.ด่าน อ.กาบเชิง
  { name: "ด่านช่องจอม อ.กาบเชิง จ.สุรินทร์", lat: 14.42, lng: 103.51 },

  // ศรีสะเกษ – ช่องสะงำ / แนวเขาพระวิหาร
  { name: "ด่านช่องสะงำ จ.ศรีสะเกษ", lat: 14.4, lng: 104.73 },

  // อุบลราชธานี – โซนโดมประดิษฐ์ อ.น้ำยืน
  { name: "ต.โดมประดิษฐ์ อ.น้ำยืน จ.อุบลราชธานี", lat: 14.43, lng: 105.1 },

  // จันทบุรี – ชายแดนฝั่งโป่งน้ำร้อน / บ้านแหลม (ใช้ค่าประมาณ)
  { name: "แนวชายแดน จ.จันทบุรี", lat: 12.6, lng: 102.2 },

  // ตราด – ด่านบ้านหาดเล็ก อ.คลองใหญ่
  { name: "ด่านบ้านหาดเล็ก จ.ตราด", lat: 11.75, lng: 102.9 },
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

// ----------------- helper: ประเมินความเสี่ยงตาม “แนวเฝ้าระวัง” -----------------
// ปรับ threshold ได้ตามที่ต้องการ
function evaluateRisk(distanceKm) {
  if (distanceKm <= 20) {
    // ในระยะยิงตรงของจรวด BM-21 / RM-70 โดยประมาณ
    return {
      level: "danger",
      message:
        "คุณอยู่ในระยะเสี่ยงสูงจากอาวุธ BM-21, RM-70 และปืนใหญ่อื่น ๆ (ควรติดตามประกาศทางการและเตรียมแผนอพยพฉุกเฉิน)",
    };
  }

  if (distanceKm <= 60) {
    // โซน “แนวเฝ้าระวัง” ตามแผนที่เตือนภัย (แนวกระสุน/สะเก็ด)
    return {
      level: "warning",
      message:
        "คุณอยู่ในแนวเฝ้าระวังผลกระทบจากชายแดน (ควรติดตามข่าวจากทางการอย่างใกล้ชิด)",
    };
  }

  // นอกแนวเฝ้าระวังหลัก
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
  let minDistance = Infinity;

  for (const p of BORDER_POINTS) {
    const d = haversineDistanceKm(lat, lng, p.lat, p.lng);
    if (d < minDistance) {
      minDistance = d;
      nearestBorder = p;
    }
  }

  const risk = evaluateRisk(minDistance);

  return res.json({
    ok: true,
    nearestBorder,
    distanceKm: minDistance,
    risk,
  });
});

// ----------------- start server -----------------
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
