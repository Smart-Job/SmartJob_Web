// Dựng đoạn Markdown mà trợ lý trả về thành HTML.
//
// KHÔNG dùng thư viện: câu trả lời chỉ có in đậm, in nghiêng, mã ngắn, danh
// sách và tiêu đề — bấy nhiêu không đáng thêm một gói vào gói nạp đầu trang.
//
// AN TOÀN LÀ LÝ DO CHÍNH. Chữ ở đây do một mô hình ngôn ngữ sinh ra, mà mô hình
// thì nhắc lại được bất cứ thứ gì người dùng gõ vào. Nên mọi ký tự được thoát
// TRƯỚC, sau đó mới gắn thẻ của mình vào — thẻ HTML lọt trong câu trả lời sẽ
// hiện ra thành chữ chứ không chạy. Liên kết cũng không được dựng: mô hình bịa
// địa chỉ được, mà một đường dẫn bịa trông như thật thì nguy hơn là không có.

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

export class MarkdownText {

  render(source: string): string {
    const lines = (source ?? '').replace(/\r\n?/g, '\n').split('\n');
    const out: string[] = [];
    let paragraph: string[] = [];
    let list: 'ul' | 'ol' | '' = '';

    const closeParagraph = () => {
      if (paragraph.length) {
        out.push('<p>' + paragraph.join('<br>') + '</p>');
        paragraph = [];
      }
    };
    const closeList = () => {
      if (list) {
        out.push('</' + list + '>');
        list = '';
      }
    };
    const openList = (kind: 'ul' | 'ol') => {
      if (list !== kind) {
        closeList();
        out.push('<' + kind + '>');
        list = kind;
      }
    };

    for (const line of lines) {
      const body = line.trim();
      if (!body) {
        closeParagraph();
        closeList();
        continue;
      }

      const heading = /^(#{1,6})\s+(.+)$/.exec(body);
      if (heading) {
        closeParagraph();
        closeList();
        // Câu trả lời nằm trong trang đã có tiêu đề riêng, nên mọi bậc tiêu đề
        // của Markdown đổ về một cỡ: nó đánh dấu một mục, không mở một trang.
        out.push('<b class="md-head">' + this.inline(heading[2]) + '</b>');
        continue;
      }

      const bullet = /^[-*+]\s+(.+)$/.exec(body);
      const numbered = /^\d{1,3}[.)]\s+(.+)$/.exec(body);
      if (bullet || numbered) {
        closeParagraph();
        openList(bullet ? 'ul' : 'ol');
        // Mức lồng thể hiện bằng lề trái chứ không bằng danh sách trong danh
        // sách: mô hình thụt lề không đều, lồng thật thì dễ ra cây méo.
        const indent = line.length - line.replace(/^\s+/, '').length;
        const sub = indent >= 2 ? ' class="md-sub"' : '';
        out.push('<li' + sub + '>' + this.inline((bullet ?? numbered)![1]) + '</li>');
        continue;
      }

      closeList();
      paragraph.push(this.inline(body));
    }

    closeParagraph();
    closeList();
    return out.join('');
  }

  /** Thoát trước, gắn thẻ sau — thứ tự này là chỗ dựa của cả tệp. */
  private inline(text: string): string {
    const safe = text.replace(/[&<>"']/g, ch => ESCAPES[ch]);
    return safe
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<i>$2</i>');
  }
}
