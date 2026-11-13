import {qrMatrix, qrSvgPath} from './qrCode';

describe('qrCode — bộ mã hoá QR tối giản', () => {
  // Ô định vị 7×7 ở ba góc: viền đen, vành trắng, lõi đen 3×3.
  function hasFinder(m: boolean[][], x0: number, y0: number): boolean {
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        const ring = Math.max(Math.abs(x - 3), Math.abs(y - 3));
        if (m[y0 + y][x0 + x] !== (ring !== 2)) {
          return false;
        }
      }
    }
    return true;
  }

  it('đường dẫn ngắn ra phiên bản nhỏ (25×25 ô), đủ ba ô định vị', () => {
    const m = qrMatrix('https://phhjob.click/');
    expect(m.length).toBe(25);
    expect(m.every(row => row.length === 25)).toBeTrue();
    expect(hasFinder(m, 0, 0)).toBeTrue();
    expect(hasFinder(m, 18, 0)).toBeTrue();
    expect(hasFinder(m, 0, 18)).toBeTrue();
    // Ô tối cố định cạnh ô định vị dưới trái.
    expect(m[25 - 8][8]).toBeTrue();
  });

  it('chuỗi dài hơn thì lên phiên bản lớn hơn; quá dài thì báo lỗi', () => {
    expect(qrMatrix('x'.repeat(150)).length).toBeGreaterThan(41);
    expect(() => qrMatrix('x'.repeat(400))).toThrowError();
  });

  it('cùng đầu vào cho cùng ma trận', () => {
    expect(qrMatrix('https://a.b/')).toEqual(qrMatrix('https://a.b/'));
  });

  it('qrSvgPath chừa viền trắng 4 ô', () => {
    const path = qrSvgPath([[true]], 4);
    expect(path).toBe('M4 4h1v1h-1z');
  });
});
