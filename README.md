# Study Checklist

Ứng dụng web tiếng Việt để theo dõi lịch ôn tập, kỳ thi và checklist theo giờ Việt Nam. Dữ liệu cá nhân được lưu trong trình duyệt. Có thể xuất và nhập bản sao lưu JSON.

## Chạy ứng dụng

Yêu cầu Node.js 22.18 trở lên.

```sh
npm ci
npm run dev
```

Build production bằng `npm run build`. Mở bản build cục bộ bằng `npm run preview`. Vercel dùng cấu hình Vite và thư mục đầu ra `dist`.

Lịch có sẵn nằm trong [data/exam_schedule.json](data/exam_schedule.json).
