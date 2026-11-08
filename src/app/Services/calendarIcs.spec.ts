// Tệp .ics: CRLF, giờ UTC có Z, thoát chữ đúng RFC 5545 và gập dòng theo byte.

import {buildIcs, downloadIcs, escapeIcsText, foldIcsLine, icsDate} from './calendarIcs';

describe('calendarIcs', () => {

  it('thoát \\ ; , và xuống dòng, dấu \\ thoát trước', () => {
    expect(escapeIcsText('a\\b; c, d\ne\r\nf')).toBe('a\\\\b\\; c\\, d\\ne\\nf');
    expect(escapeIcsText(null)).toBe('');
  });

  it('giờ UTC dạng yyyyMMddTHHmmssZ', () => {
    expect(icsDate(new Date('2026-11-08T03:30:05.123Z'))).toBe('20261108T033005Z');
  });

  it('gập dòng ở 75 octet, không cắt giữa chữ có dấu', () => {
    const line = 'SUMMARY:' + 'ệ'.repeat(40);
    const folded = foldIcsLine(line);
    const encoder = new TextEncoder();
    const parts = folded.split('\r\n');
    expect(parts.length).toBeGreaterThan(1);
    parts.forEach((part, index) => {
      expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
      if (index) {
        expect(part.startsWith(' ')).toBeTrue();
      }
    });
    // Gỡ gập thì ra nguyên dòng cũ.
    expect(folded.replace(/\r\n /g, '')).toBe(line);
  });

  it('dựng VCALENDAR đủ trường, mọi dòng kết thúc bằng CRLF', () => {
    const text = buildIcs({
      uid: 'interview-7@smartjob',
      start: new Date('2026-11-10T02:00:00Z'),
      end: new Date('2026-11-10T03:00:00Z'),
      stamp: new Date('2026-11-08T00:00:00Z'),
      title: 'Phỏng vấn: Lập trình viên, Java',
      location: '12 Lê Lợi, Quận 1',
      description: 'Vòng 1\nMang CMND',
      url: 'https://phhjob.click/interviews/7'
    });
    expect(text.endsWith('\r\n')).toBeTrue();
    expect(text.replace(/\r\n/g, '')).not.toContain('\n');
    const lines = text.split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('VERSION:2.0');
    expect(lines).toContain('DTSTART:20261110T020000Z');
    expect(lines).toContain('DTEND:20261110T030000Z');
    expect(lines).toContain('DTSTAMP:20261108T000000Z');
    expect(lines).toContain('SUMMARY:Phỏng vấn: Lập trình viên\\, Java');
    expect(lines).toContain('LOCATION:12 Lê Lợi\\, Quận 1');
    expect(lines).toContain('DESCRIPTION:Vòng 1\\nMang CMND');
    expect(lines).toContain('URL:https://phhjob.click/interviews/7');
    expect(lines[lines.length - 2]).toBe('END:VCALENDAR');
  });

  it('bỏ LOCATION và DESCRIPTION khi trống', () => {
    const text = buildIcs({uid: 'x', start: new Date(0), end: new Date(60000), title: 'T'});
    expect(text).not.toContain('LOCATION');
    expect(text).not.toContain('DESCRIPTION');
  });

  it('tải xuống bằng blob rồi thu hồi địa chỉ', (done) => {
    spyOn(URL, 'createObjectURL').and.returnValue('blob:ics');
    const revoke = spyOn(URL, 'revokeObjectURL');
    const click = spyOn(HTMLAnchorElement.prototype, 'click');
    downloadIcs('a.ics', 'BEGIN:VCALENDAR\r\n');
    expect(click).toHaveBeenCalled();
    setTimeout(() => {
      expect(revoke).toHaveBeenCalledWith('blob:ics');
      done();
    }, 5);
  });
});
