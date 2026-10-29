// Dựng địa chỉ phòng họp trực tuyến từ giấy vào phòng mà backend cấp.
//
// Backend trả mã phòng và token của VideoSDK nhưng không trả địa chỉ trang, vì
// trang là của VideoSDK chứ không phải của mình. Phòng mở ở thẻ mới nên màn
// lịch phỏng vấn vẫn còn đó; rời phòng thì redirectOnLeave đưa chính thẻ ấy về
// lại buổi vừa dự.

import {VIDEO_ROOM_URL} from '../app.constants';
import {JoinRoom} from '../Models/interview';

/**
 * backUrl là địa chỉ tuyệt đối để quay về sau khi rời phòng.
 *
 * fallbackName là tên dùng khi giấy vào phòng không kèm tên — tên không bao
 * giờ được để trống, xem chú thích trong thân hàm.
 *
 * participantId do backend cấp phải được gửi đi: máy chủ phòng họp báo về
 * backend ai vào ai ra theo mã này, thiếu nó thì VideoSDK tự sinh một mã lạ và
 * backend không ghép được số phút có mặt vào đúng người.
 */
export function roomUrl(room: JoinRoom, backUrl: string, language: string, fallbackName: string): string {
  const query = new URLSearchParams();
  query.set('token', room.token);
  query.set('meetingId', room.roomId);
  if (room.participantId) {
    query.set('participantId', room.participantId);
  }
  // Tên không được để trống. Màn thử thiết bị có ô nhập tên nên bình thường
  // không sao, nhưng ai tắt màn đó đi thì phòng họp vào thẳng với tên rỗng và
  // hỏng ngay từ bước bắt tay. Giấy vào phòng thiếu tên thì lấy tên đang đăng
  // nhập, cùng lắm là một chữ chung chung, chứ không bỏ trống.
  const name = (room.displayName ?? '').trim() || fallbackName.trim();
  if (name) {
    query.set('name', name);
  }

  // Bật sẵn mic và camera, nhưng joinScreenEnabled giữ lại màn thử thiết bị
  // trước khi vào — đây là buổi phỏng vấn, không ai muốn lọt vào phòng khi
  // chưa kịp nhìn mình trong khung hình.
  query.set('joinScreenEnabled', 'true');
  query.set('micEnabled', 'true');
  query.set('webcamEnabled', 'true');

  // Chia sẻ màn hình để còn trình bày bài làm; chat để gửi đường dẫn.
  query.set('screenShareEnabled', 'true');
  query.set('chatEnabled', 'true');

  // Ứng viên là khách trong phòng: không kết thúc buổi của người khác, không
  // bật tắt ghi hình, và rời phòng là về thẳng chứ không mời vào lại.
  query.set('participantCanEndMeeting', 'false');
  query.set('participantCanToggleRecording', 'false');
  query.set('leftScreenRejoinButtonEnabled', 'false');

  query.set('redirectOnLeave', backUrl);
  query.set('language', language);

  return VIDEO_ROOM_URL + '?' + query.toString();
}
