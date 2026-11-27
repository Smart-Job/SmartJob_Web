// Sắp xếp lại các mục trên tờ CV của chính người dùng.
//
// Mẫu CV do quản trị viên dựng và nó cố định: mục nào trước, mục nào sang cột
// phụ đều đã chốt trong templateHtml. Nhưng hai người dùng cùng một mẫu lại cần
// hai thứ tự khác nhau — người mới ra trường muốn học vấn lên trước kinh
// nghiệm, người làm 8 năm thì ngược lại — và có mục họ không có gì để điền.
//
// Nên ở đây không sửa mẫu. Chỗ nào trong mẫu có data-section-code thì coi là
// MỘT MỤC CÓ THỂ DI CHUYỂN, và các mục cùng cha là một KHỐI (mẫu một cột có một
// khối, mẫu hai cột có hai, ba khối). Người dùng kéo mục trong một khối hoặc
// sang khối khác; app xếp lại đúng các thẻ đó trong HTML mẫu rồi mới đổ dữ liệu.
//
// Backend không có cột nào để chứa cách xếp này — body của PUT /resumes/{id}
// chỉ có nội dung và một chuỗi `html`. Nên cách xếp được nhúng vào chính chuỗi
// html đó dưới dạng một comment base64, giống cách bộ dựng bên quản trị nhúng
// cấu hình của nó. Mở CV lần sau là đọc lại được.

const PREFIX = 'cv-arrange:';

/** Thẻ bọc của một khối, suy từ class mà bộ dựng bên quản trị đặt. */
export type ZoneKind = 'page' | 'main' | 'side';

export interface ArrangePlan {
  /** Thứ tự mã mục của từng khối, theo chỉ số khối trong mẫu gốc. */
  zones: string[][];
  /** Mã mục người dùng đã ẩn. */
  hidden: string[];
}

export interface ArrangeZone {
  index: number;
  kind: ZoneKind;
  codes: string[];
}

/* ---------- Đọc / ghi cách xếp ---------- */

// base64 chứ không phải JSON thẳng: comment HTML đứt ngay khi gặp "--", mà mã
// mục thì do backend đặt nên không có gì bảo đảm nó sạch. Đi qua TextEncoder
// cho an toàn với ký tự ngoài Latin-1.
function encode(plan: ArrangePlan): string {
  const bytes = new TextEncoder().encode(JSON.stringify(plan));
  let binary = '';
  bytes.forEach(byte => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

/** Comment nhúng vào đầu chuỗi html gửi lên backend. */
export function arrangeComment(plan: ArrangePlan): string {
  return `<!--${PREFIX}${encode(plan)}-->`;
}

function isPlan(value: unknown): value is ArrangePlan {
  const plan = value as {zones?: unknown; hidden?: unknown} | null;
  return !!plan
    && Array.isArray(plan.zones)
    && Array.isArray(plan.hidden)
    && plan.hidden.every((code: unknown) => typeof code === 'string')
    && plan.zones.every((zone: unknown) =>
      Array.isArray(zone) && zone.every((code: unknown) => typeof code === 'string'));
}

/**
 * Đọc cách xếp ra khỏi chuỗi html đã lưu. Trả null nếu CV chưa từng được xếp
 * lại, hoặc chuỗi bị sửa tay — lúc đó dùng đúng thứ tự của mẫu.
 */
export function readArrange(html: string): ArrangePlan | null {
  const match = new RegExp('<!--' + PREFIX + '([A-Za-z0-9+/=]+)-->').exec(html ?? '');
  if (!match) {
    return null;
  }
  try {
    const binary = atob(match[1]);
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    return isPlan(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/* ---------- Đọc các khối trong mẫu ---------- */

function parse(html: string): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = html;
  return root;
}

function kindOf(parent: Element): ZoneKind {
  if (parent.classList.contains('cv-side')) {
    return 'side';
  }
  if (parent.classList.contains('cv-main')) {
    return 'main';
  }
  return 'page';
}

interface Group {
  parent: Element;
  nodes: Element[];
}

/**
 * Gom các mục theo thẻ cha. Thứ tự khối là thứ tự xuất hiện trong HTML, nên nó
 * giữ nguyên giữa các lần mở CV — cách xếp lưu theo chỉ số khối mới có nghĩa.
 */
function groupsOf(root: HTMLElement): Group[] {
  const groups: Group[] = [];

  for (const node of Array.from(root.querySelectorAll('[data-section-code]'))) {
    const parent = node.parentElement;
    // Mục lồng trong mục: không di chuyển được một cách có nghĩa, bỏ qua.
    if (!parent || node.parentElement?.closest('[data-section-code]')) {
      continue;
    }
    const found = groups.find(group => group.parent === parent);
    if (found) {
      found.nodes.push(node);
    } else {
      groups.push({parent: parent, nodes: [node]});
    }
  }
  return groups;
}

function codeOf(node: Element): string {
  return node.getAttribute('data-section-code') ?? '';
}

/** Các khối của mẫu kèm thứ tự mục hiện tại — dùng để dựng bảng kéo thả. */
export function zonesOf(templateHtml: string): ArrangeZone[] {
  return groupsOf(parse(templateHtml)).map((group, index) => ({
    index: index,
    kind: kindOf(group.parent),
    codes: group.nodes.map(codeOf).filter(Boolean)
  }));
}

/**
 * Cách xếp đúng bằng mẫu gốc: không ẩn gì, thứ tự giữ nguyên.
 *
 * Luôn có một cách xếp trong tay thì màn sửa không phải phân biệt "chưa xếp" và
 * "đã xếp" ở mọi chỗ dùng tới nó.
 */
export function planOf(templateHtml: string): ArrangePlan {
  return {zones: zonesOf(templateHtml).map(zone => [...zone.codes]), hidden: []};
}

/**
 * Bù cho cách xếp đã lưu những mục mà nó không biết.
 *
 * Mẫu có thể đã được quản trị viên sửa sau khi CV được xếp: mục mới xuất hiện
 * (phải hiện ra chứ không im lặng mất), mục cũ bị bỏ (phải loại khỏi cách xếp).
 */
export function mergePlan(templateHtml: string, saved: ArrangePlan): ArrangePlan {
  const zones = zonesOf(templateHtml);
  const known = new Set(zones.flatMap(zone => zone.codes));
  const placed = new Set<string>();

  const merged: string[][] = zones.map((zone, index) => {
    const order = (saved.zones[index] ?? []).filter(code => known.has(code) && !placed.has(code));
    order.forEach(code => placed.add(code));
    return order;
  });

  // Mục có trong mẫu mà cách xếp không nhắc tới: trả về đúng khối gốc của nó.
  zones.forEach((zone, index) => {
    zone.codes.forEach(code => {
      if (!placed.has(code)) {
        merged[index].push(code);
        placed.add(code);
      }
    });
  });

  return {zones: merged, hidden: saved.hidden.filter(code => known.has(code))};
}

/* ---------- Áp cách xếp vào HTML mẫu ---------- */

/**
 * Trả về một bản templateHtml đã xếp lại theo `plan`: mục đổi thứ tự, đổi khối,
 * mục bị ẩn thì GỠ HẲN khỏi HTML.
 *
 * Gỡ khỏi HTML chứ không phải ẩn bằng CSS: dữ liệu vẫn còn nguyên trong nội
 * dung CV và vẫn được gửi lên, nên hiện lại là có ngay. Còn một mục display:none
 * thì khi in ra PDF vẫn chiếm chỗ ở một số trình duyệt.
 */
export function applyArrange(templateHtml: string, plan: ArrangePlan): string {
  const root = parse(templateHtml);
  const groups = groupsOf(root);
  if (!groups.length) {
    return templateHtml;
  }

  // Mỗi khối cắm một mốc ở đúng chỗ mục đầu tiên của nó, rồi mới rút hết mục
  // ra. Không có mốc thì không biết chèn trả vào đâu giữa <style>, <header> và
  // những thẻ khác của mẫu.
  const anchors = groups.map(group => {
    const anchor = root.ownerDocument.createComment('sj');
    group.parent.insertBefore(anchor, group.nodes[0]);
    return anchor;
  });

  const byCode = new Map<string, Element>();
  groups.forEach(group => group.nodes.forEach(node => {
    byCode.set(codeOf(node), node);
    node.remove();
  }));

  const hidden = new Set(plan.hidden);
  const used = new Set<string>();

  plan.zones.forEach((codes, index) => {
    const anchor = anchors[index];
    if (!anchor) {
      return;
    }
    codes.forEach(code => {
      const node = byCode.get(code);
      if (!node || used.has(code) || hidden.has(code)) {
        return;
      }
      used.add(code);
      anchor.parentNode?.insertBefore(node, anchor);
    });
  });

  // Mục không có trong cách xếp (mẫu vừa được sửa thêm mục) trả về khối gốc.
  groups.forEach((group, index) => {
    group.nodes.forEach(node => {
      const code = codeOf(node);
      if (used.has(code) || hidden.has(code)) {
        return;
      }
      used.add(code);
      anchors[index].parentNode?.insertBefore(node, anchors[index]);
    });
  });

  anchors.forEach(anchor => anchor.remove());

  // Cột rỗng thì bỏ luôn thẻ bọc, nếu không tờ CV có một dải trắng rộng bằng
  // cả cột mà không ai hiểu vì sao.
  for (const column of Array.from(root.querySelectorAll('.cv-side, .cv-main'))) {
    if (!column.children.length) {
      column.remove();
    }
  }

  return root.innerHTML;
}
