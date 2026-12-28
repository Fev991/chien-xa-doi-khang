<div align="center">
  <img src="store-assets/icon-512.png" alt="Chiến Xa Đối Kháng" width="120" height="120" />
  <h1>Chiến Xa Đối Kháng — Tactical Tank Arena</h1>
  <p>Game bắn xe tăng chiến thuật 2D góc nhìn từ trên xuống — hỗ trợ <b>Web (PWA)</b>, <b>Android APK</b>, <b>1v1 Online (Mã phòng)</b>, <b>1v1 Bluetooth</b> và <b>Tự động cập nhật OTA</b>.</p>

  <p>
    <a href="https://fev991.github.io/chien-xa-doi-khang/"><b>🎮 CHƠI NGAY TRÊN WEB</b></a>
    &nbsp;·&nbsp;
    <a href="https://github.com/Fev991/chien-xa-doi-khang/releases/latest"><b>📱 TẢI ANDROID APK (1.48 MB)</b></a>
    &nbsp;·&nbsp;
    <a href="https://fev991.github.io/chien-xa-doi-khang/privacy.html"><b>🔒 Chính sách bảo mật</b></a>
  </p>
</div>

---

## Tính năng nổi bật

- **4 Lớp Chiến Xa & 10 Skin HD Sưu Tầm** (`Vanguard`, `Striker`, `Titan`, `Ricochet`) cùng **Kho Skin mua bằng Xu** (*Huyết Long Đỏ*, *Bóng Ma Cyber*, *Panzer IV*, *Mãnh Hổ Tiger-II*, *Pháo Đài KV-2*, *Siêu Tăng Bắc Cực E-100*, *Song Nòng Thép*, *Chiến Xa Bay Sci-Fi*), **Nâng cấp Xưởng Xe** và **5 Thành Tựu Thưởng Xu** lưu cục bộ.
- **5 Bản Đồ Chiến Thuật** (*Thảo Nguyên Chiến Trận*, *Hẻm Núi Sa Mạc*, *Đấu Trường Cyber*, *❄️ Bắc Cực Băng Giá* với mặt băng trượt drift, *🌋 Pháo Đài Dung Nham* với 2 cổng dịch chuyển tức thời) cùng bụi cây ẩn nấp, bệ tăng tốc, rào chắn phá hủy được và thùng xăng nổ lan.
- **Máy Bay Thả Hòm Quà Tiếp Tế (Air-Drop)**: Thả dù ngẫu nhiên 5 siêu kỹ năng (*Đạn 3 Tia*, *Liên Thanh Max*, *Đạn Xuyên Tốc Độ*, *Pháo Đài Bất Tử*, *Đạn Nổ Xuyên Giáp*) — 100% đạn bay thẳng công bằng để né tránh.
- **4 Chế Độ Chơi**:
  - 🤖 **1P vs AI** (3 độ khó *Dễ / Thường / Khó*, AI tìm đường lưới BFS không đâm tường, thể thức 1 ván / Bo3).
  - 🤝 **2v2 Đồng Đội** (Bạn + 1 AI Đồng Đội đối đầu 2 Chiến Xa Địch).
  - ☠️ **Sinh Tồn · Đánh Boss** (5 đợt tiến công cùng 2 Boss Dreadnought khổng lồ).
  - 🌐📡 **Solo 1v1 PvP**: Chơi 2 người trên 1 máy, **1v1 Online từ xa bằng Mã Phòng 4 ký tự (WebRTC P2P)**, hoặc **1v1 Bluetooth offline giữa 2 điện thoại Android**.
- **Biểu Cảm Nhanh (Quick Emotes)** (`😎 🔥 😂 👍` bằng phím `1–4` hoặc nút `😀` trên HUD, đồng bộ cả 1v1 Online & Bluetooth).
- **Điều khiển tối ưu PC & Mobile**: Chuột ngắm bắn / Bàn phím / Kéo nút ngắm kiểu Brawl Stars trên cảm ứng + Rung phản hồi.
- **Tự Động Cập Nhật Ngầm (OTA Live Update)**: Bản APK Android tự tải gói cập nhật (~145 KB) từ GitHub Pages và áp dụng offline không cần cài lại APK.

---

## Phát triển & Phát hành nhanh

### 1. Đẩy bản cập nhật OTA (Mọi máy đã cài APK tự cập nhật)
```powershell
npm run ota:bump
git add -A
git commit -m "Update v1.1.x"
git push
```

### 2. Build lại bản Production APK & Google Play AAB (khi sửa code Java Android)
```powershell
.\build-release.ps1
```

## Bản quyền Asset
- **Chiến xa HD, Tháp pháo, Bánh xích, Đạn, Vụ nổ 9 khung hình:** *Free 2D Battle Tank Game Assets* (CraftPix.net qua OpenGameArt).
- **Máy bay B-17 Air-Drop:** *Top Down Planes Sprites Pack* (Unlucky Studio — CC0).
- **Sàn Cyber Hex, Cổng dịch chuyển 3D & Texture mặt đất/tường HD:** Tatermand, VividReality & OpenGameArt CC0 packs ([CREDITS.txt](assets/hd/CREDITS.txt)).
- **Vật cản, thùng xăng, bụi cây:** *Top-Down Tanks Redux* của **Kenney** (CC0 — [License.txt](assets/kenney/License.txt)).
