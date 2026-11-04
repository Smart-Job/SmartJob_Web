# ---------- Giai đoạn 1: build ----------
FROM node:20-alpine AS build

WORKDIR /app

# Cài dependency trước, tách khỏi source code. Sửa code mà package.json không đổi
# thì Docker dùng lại lớp cache này, khỏi cài lại từ đầu.
#
# Dùng `npm install` chứ không `npm ci`, và chặn vùng nhớ của Node ở 512MB:
# máy build nhỏ bị hết RAM giữa chừng, chặn lại thì Node dọn rác sớm thay vì
# bị hệ điều hành giết. Đánh đổi: `npm install` được phép sửa package-lock.json
# và lấy bản mới hơn trong khoảng cho phép, nên bản build không còn lặp lại y
# hệt như `npm ci`.
COPY package.json package-lock.json ./
RUN NODE_OPTIONS="--max-old-space-size=512" npm install

COPY . .

# Thay URL backend bằng một chỗ giữ chỗ, để lúc chạy container mới điền vào.
# Nhờ vậy một image dùng được cho cả dev / staging / production, không phải
# build lại mỗi khi đổi backend.
RUN sed -i "s#^export const API_URL = .*#export const API_URL = '__API_BASE_URL__/api/v1/';#" src/app/app.constants.ts \
    && grep -q "__API_BASE_URL__" src/app/app.constants.ts

RUN npm run build

# ---------- Giai đoạn 2: phục vụ ----------
FROM nginx:1.27-alpine

# URL backend mặc định. Ghi đè lúc chạy bằng -e API_BASE_URL=...
ENV API_BASE_URL=https://api.phhjob.click

COPY nginx.conf /etc/nginx/conf.d/default.conf

# Angular 17 xuất file tĩnh vào dist/<tên project>/browser
COPY --from=build /app/dist/qlbs/browser /usr/share/nginx/html

# Image nginx chính thức tự chạy mọi script trong /docker-entrypoint.d/ lúc khởi
# động, nên không cần khai báo lại ENTRYPOINT.
COPY docker-entrypoint.sh /docker-entrypoint.d/40-smartjob-api-url.sh
RUN chmod +x /docker-entrypoint.d/40-smartjob-api-url.sh

EXPOSE 80
