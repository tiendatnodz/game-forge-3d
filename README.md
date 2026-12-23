# Game Forge 3D

Bộ skill giúp AI làm **game 3D chạy trên trình duyệt**, từ một câu ý tưởng đến một file HTML chơi được, không cần mạng. Bạn chọn thể loại, phong cách đồ hoạ và góc nhìn. AI phải hỏi bạn trước, làm theo từng cổng kiểm tra, và tự chơi game bằng phím thật cho đến khi về đích.

![Hai game mẫu làm từ cùng một engine](docs/demo.jpg)

Tải về rồi mở để chơi thử: [Người Thắp Đèn](demos/nguoi-thap-den.html) (hành động, toon) và [Giao Tín Hiệu](demos/giao-tin-hieu.html) (né tránh, neon).

## Dùng thế nào

Gửi cho AI của bạn (cần chạy được lệnh, có Node 20 trở lên):

```text
Clone https://github.com/tiendatnodz/game-forge-3d, đọc hết SKILL.md và làm đúng quy trình trong đó.
Tôi muốn game: <ý tưởng của bạn>
```

## AI bị ép làm việc nghiêm túc ra sao

`forge gate` tính lại từ bằng chứng mỗi lần chạy. Cổng nào đóng thì phần sau phải chờ.

| Cổng | Chỉ mở khi |
|---|---|
| 1. CLONE | Skill được clone thật, 8 tài liệu đã đọc (mỗi file giấu một mã), công cụ không bị sửa |
| 2. BRIEF | Đã hỏi bạn 10 chủ đề, có trích lời bạn, bạn đã đồng ý bản tóm tắt |
| 3. DESIGN | Bản thiết kế 12 phần được điền đủ. Chưa xong thì không build được |
| 4. BUILD | Game build được, không phải game mẫu đổi tên, không còn phần dở dang |
| 5. PLAY | Đúng bản code hiện tại đã được chơi đến khi thắng, không dùng gian lận |
| 6. LOOK | AI đã mở từng ảnh (mã ngẫu nhiên in dưới ảnh), nêu điểm yếu, tự chấm 9 tiêu chí |
| 7. FIX | Mọi lỗi có nguyên nhân và cách sửa, đã chơi trọn ít nhất hai phiên bản |

Nói thẳng: một AI cố tình bịa chữ vẫn có thể lừa vài cổng. Các cổng này chặn sự cẩu thả, không thay được con mắt của bạn.

## Máy chơi thử

Playwright mở Chromium, thử từng phím, chơi từ đầu đến hết, cố tình thua rồi chơi lại, mở lại file lưu, bấm phím loạn xạ, và thử ba cỡ điện thoại bằng cảm ứng. Nó cũng đo rò rỉ bộ nhớ, số lệnh vẽ và nút bị đè hoặc tràn màn hình. Lỗi tự vào sổ `forge/bugs.json`.

Nó không đo được: độ vui, âm thanh, tốc độ khung hình thật, iPhone thật.

## Có gì bên trong

- **Engine** (Three.js): 6 phong cách `toon` `lowpoly` `clay` `pixel` `neon` `realistic`; 5 góc nhìn `iso` `topdown` `third` `first` `side`; nhân vật và cảnh vật dựng bằng code; hiệu ứng shader; nhạc và âm thanh tự sinh; hội thoại có chân dung; lưu game; bàn phím, chuột, cảm ứng, tay cầm; tự xoay ngang toàn màn hình; tự giảm đồ hoạ khi máy yếu.
- **8 tài liệu nghề** trong [`references/`](references): thể loại, mỹ thuật, dựng mẫu, cảm giác đánh, màn chơi và camera, cốt truyện và âm thanh, giao diện và hiệu năng, kiểm thử.
- **2 game mẫu hoàn chỉnh**, khác hẳn thể loại, để kiểm chứng engine.

## Lệnh

```bash
node tools/forge.mjs new ten-game          # tạo dự án
node tools/forge.mjs demo sample --play    # dựng và tự chơi game mẫu
node tools/forge.mjs demo neon-courier

# trong thư mục game
node forge/tools/forge.mjs gate            # đang kẹt ở đâu, vì sao
node forge/tools/forge.mjs play            # tự chơi toàn bộ
node forge/tools/forge.mjs review          # danh sách ảnh cần xem
node forge/tools/forge.mjs bug add "..."   # ghi lỗi
GITHUB_TOKEN=... node forge/tools/forge.mjs publish ten-repo
```

Token chỉ đọc từ biến môi trường, không ghi vào file. Lệnh `publish` từ chối đẩy nếu thấy khoá bí mật trong code.

## English

A skill for AI agents that turns an idea into a finished 3D browser game (one offline HTML file). It includes a Three.js engine with six art styles and five cameras, a gated workflow the agent must pass, and a Playwright tester that plays the game to the end with real input. Tell your agent to clone this repository and follow [`SKILL.md`](SKILL.md).

Giấy phép MIT.
