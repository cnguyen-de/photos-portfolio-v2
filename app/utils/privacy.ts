interface PrivacySection {
  title: string
  text: string
}

/**
 * What the site does with data about people. Whoever changes what is stored, for how long or who
 * receives it changes all three texts, and `PRIVACY_DATE`.
 */
export const PRIVACY: Record<'en' | 'de' | 'vi', PrivacySection[]> = {
  en: [
    {
      title: 'In short',
      text: 'You need no account. There is no advertising, we do not count visitors, and nothing is loaded from other companies’ sites.',
    },
    {
      title: 'When you visit',
      text: 'The site runs on servers of Cloudflare, Inc., 101 Townsend Street, San Francisco, CA 94107, USA, which works on our behalf. Your device sends its IP address with every request, because the site could not answer otherwise. We do not store it. The photos and the database are in the European Union, but a request can pass through Cloudflare servers in other countries. Cloudflare takes part in the EU-US Data Privacy Framework. If something breaks, we keep a technical error message for up to 7 days. The legal basis is our interest in a site that works and is secure (Article 6(1)(f) GDPR).',
    },
    {
      title: 'When you like a photo',
      text: 'Your browser gets a cookie called “visitor” with a random number, so that the site knows which photos you liked. We store this number and the time with the photo until you take the like back or the photo is deleted. For a minute we also count how many likes come from your IP address, to stop abuse. The legal basis is our interest in showing which photos people enjoy (Article 6(1)(f) GDPR).',
    },
    {
      title: 'Cookies',
      text: '“language” remembers your language, “theme” the light or dark look if you choose one, and “visitor” your likes. Each lasts up to one year. The site needs them for what you ask it to do (Section 25(2) no. 2 TDDDG), so there is no cookie banner.',
    },
    {
      title: 'Login',
      text: 'Only the owner of the photos can log in, with Google. Google Ireland Limited tells us the name, email address and picture of the account. They are kept in a cookie for up to 30 days, and the email address also in our database. We store nothing about other accounts that try it.',
    },
    {
      title: 'Are you in a photo?',
      text: 'If you do not want to be shown here, write to us at the address below.',
    },
    {
      title: 'Your rights',
      text: 'You can ask what we have stored about you and have it corrected, deleted, restricted or handed to you. You can object to what we do on the basis of our interests. You can also complain to a data protection authority, for example Der Hessische Beauftragte für Datenschutz und Informationsfreiheit, Wilhelmstraße 7, 65185 Wiesbaden, Germany.',
    },
  ],
  de: [
    {
      title: 'Kurz gesagt',
      text: 'Sie brauchen kein Konto. Es gibt keine Werbung, wir zählen keine Besucher, und es wird nichts von Seiten anderer Firmen geladen.',
    },
    {
      title: 'Wenn Sie die Seite besuchen',
      text: 'Die Seite läuft auf Servern der Cloudflare, Inc., 101 Townsend Street, San Francisco, CA 94107, USA, die in unserem Auftrag arbeitet. Ihr Gerät sendet bei jeder Anfrage seine IP-Adresse mit, sonst könnte die Seite nicht antworten. Wir speichern sie nicht. Die Fotos und die Datenbank liegen in der Europäischen Union, eine Anfrage kann aber über Server von Cloudflare in anderen Ländern laufen. Cloudflare nimmt am EU-US Data Privacy Framework teil. Wenn etwas nicht funktioniert, bewahren wir eine technische Fehlermeldung bis zu 7 Tage auf. Rechtsgrundlage ist unser Interesse an einer Seite, die funktioniert und sicher ist (Art. 6 Abs. 1 Buchst. f DSGVO).',
    },
    {
      title: 'Wenn Ihnen ein Foto gefällt',
      text: 'Ihr Browser bekommt ein Cookie namens „visitor“ mit einer zufälligen Nummer, damit die Seite weiß, welche Fotos Ihnen gefallen. Wir speichern diese Nummer und den Zeitpunkt zum Foto, bis Sie den Like zurücknehmen oder das Foto gelöscht wird. Eine Minute lang zählen wir außerdem, wie viele Likes von Ihrer IP-Adresse kommen, um Missbrauch zu verhindern. Rechtsgrundlage ist unser Interesse daran, zu zeigen, welche Fotos gefallen (Art. 6 Abs. 1 Buchst. f DSGVO).',
    },
    {
      title: 'Cookies',
      text: '„language“ merkt sich Ihre Sprache, „theme“ das helle oder dunkle Design, wenn Sie eines wählen, und „visitor“ Ihre Likes. Jedes bleibt höchstens ein Jahr. Die Seite braucht sie für das, was Sie von ihr möchten (§ 25 Abs. 2 Nr. 2 TDDDG), deshalb gibt es kein Cookie-Banner.',
    },
    {
      title: 'Anmeldung',
      text: 'Anmelden kann sich nur die Person, der die Fotos gehören, und zwar mit Google. Die Google Ireland Limited teilt uns Name, E-Mail-Adresse und Bild des Kontos mit. Sie stehen bis zu 30 Tage in einem Cookie, die E-Mail-Adresse auch in unserer Datenbank. Über andere Konten, die es versuchen, speichern wir nichts.',
    },
    {
      title: 'Sind Sie auf einem Foto?',
      text: 'Wenn Sie hier nicht gezeigt werden möchten, schreiben Sie uns an die Adresse unten.',
    },
    {
      title: 'Ihre Rechte',
      text: 'Sie können Auskunft darüber verlangen, was wir über Sie gespeichert haben, und es berichtigen, löschen, einschränken oder sich übertragen lassen. Allem, was wir auf unsere Interessen stützen, können Sie widersprechen. Sie können sich auch bei einer Datenschutzbehörde beschweren, zum Beispiel: Der Hessische Beauftragte für Datenschutz und Informationsfreiheit, Wilhelmstraße 7, 65185 Wiesbaden.',
    },
  ],
  vi: [
    {
      title: 'Tóm tắt',
      text: 'Bạn không cần tài khoản. Trang web không có quảng cáo. Chúng tôi không thống kê số người truy cập và không tải nội dung từ trang web của các công ty khác.',
    },
    {
      title: 'Khi bạn truy cập trang web',
      text: 'Trang web sử dụng máy chủ của Cloudflare, Inc., 101 Townsend Street, San Francisco, CA 94107, Hoa Kỳ. Cloudflare cung cấp dịch vụ thay mặt chúng tôi. Thiết bị của bạn gửi kèm địa chỉ IP trong mỗi yêu cầu để trang web có thể phản hồi. Chúng tôi không lưu địa chỉ này. Ảnh và cơ sở dữ liệu nằm tại Liên minh châu Âu, nhưng yêu cầu có thể đi qua máy chủ của Cloudflare ở các nước khác. Cloudflare tham gia EU-US Data Privacy Framework (Khung bảo vệ dữ liệu EU–Hoa Kỳ). Khi có lỗi, chúng tôi lưu thông báo lỗi kỹ thuật tối đa 7 ngày. Cơ sở pháp lý là lợi ích của chúng tôi trong việc duy trì trang web hoạt động ổn định và an toàn (Điều 6(1)(f) GDPR).',
    },
    {
      title: 'Khi bạn bấm thích ảnh',
      text: 'Trình duyệt của bạn nhận một cookie có tên “visitor”, chứa một mã số ngẫu nhiên để trang web ghi nhớ những ảnh bạn đã thích. Chúng tôi lưu mã số này và thời điểm bạn bấm thích cho từng ảnh, cho đến khi bạn bỏ thích hoặc ảnh bị xóa. Để ngăn lạm dụng, chúng tôi cũng đếm số lượt thích đến từ địa chỉ IP của bạn trong vòng một phút. Cơ sở pháp lý là lợi ích của chúng tôi trong việc hiển thị những ảnh được người xem yêu thích (Điều 6(1)(f) GDPR).',
    },
    {
      title: 'Cookie',
      text: '“language” ghi nhớ ngôn ngữ của bạn, “theme” ghi nhớ chế độ sáng hoặc tối nếu bạn chọn, và “visitor” ghi nhớ những ảnh bạn đã thích. Mỗi cookie được lưu tối đa một năm. Các cookie này cần thiết để trang web thực hiện những gì bạn yêu cầu (§ 25 khoản 2 số 2 TDDDG), nên không cần bảng thông báo về cookie.',
    },
    {
      title: 'Đăng nhập',
      text: 'Chỉ chủ sở hữu ảnh mới có thể đăng nhập bằng tài khoản Google. Google Ireland Limited cho chúng tôi biết tên, địa chỉ email và ảnh đại diện của tài khoản. Các thông tin này được lưu trong cookie tối đa 30 ngày; địa chỉ email còn được lưu trong cơ sở dữ liệu của chúng tôi. Chúng tôi không lưu thông tin về các tài khoản khác thử đăng nhập.',
    },
    {
      title: 'Bạn xuất hiện trong ảnh?',
      text: 'Nếu bạn không muốn xuất hiện trong ảnh trên trang web này, hãy liên hệ với chúng tôi theo địa chỉ bên dưới.',
    },
    {
      title: 'Quyền của bạn',
      text: 'Bạn có thể yêu cầu biết chúng tôi đã lưu những dữ liệu nào về bạn, cũng như yêu cầu chỉnh sửa, xóa, hạn chế xử lý hoặc chuyển dữ liệu đó cho bạn. Bạn có thể phản đối việc xử lý dữ liệu dựa trên lợi ích của chúng tôi. Bạn cũng có thể khiếu nại với cơ quan bảo vệ dữ liệu, ví dụ: Der Hessische Beauftragte für Datenschutz und Informationsfreiheit, Wilhelmstraße 7, 65185 Wiesbaden, Đức.',
    },
  ],
}

export const PRIVACY_DATE = new Date(2026, 11, 27)
