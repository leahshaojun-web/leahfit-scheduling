export function generateIndividualReminder(booking: any, classData: any, studio: any, language = 'zh') {
  const date = new Date(classData.startTime.toDate()).toLocaleDateString(language === 'zh' ? 'zh-CN' : 'en-US', { month: 'short', day: 'numeric' });
  const time = new Date(classData.startTime.toDate()).toLocaleTimeString(language === 'zh' ? 'zh-CN' : 'en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  const name = language === 'zh' ? classData.nameZh : classData.nameEn;

  if (language === 'zh') {
    return `Hi ${booking.userName}，提醒你 ${date} ${time} 有 ${name}。\n地点：${studio.name} · ${classData.room}\n请提前 5 分钟到达。\n如果需要请假，请尽早告诉我。\n— Leah`;
  }
  return `Hi ${booking.userName}, reminder you have ${name} on ${date} at ${time}.\nVenue: ${studio.name} · ${classData.room}\nPlease arrive 5 mins early.\nLet me know in advance if you need to cancel.\n— Leah`;
}

export function generateGroupReminder(classes: any[], studio: any, language = 'zh') {
  const date = new Date(classes[0].startTime.toDate()).toLocaleDateString(language === 'zh' ? 'zh-CN' : 'en-US', { month: 'short', day: 'numeric' });

  const classList = classes.map(c => {
    const time = new Date(c.startTime.toDate()).toLocaleTimeString(language === 'zh' ? 'zh-CN' : 'en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
    const name = language === 'zh' ? c.nameZh : c.nameEn;
    const names = (c.bookings || []).map((b: any) => b.userName).join(' / ');
    if (language === 'zh') {
      return `${time} ${name}\n学员：${names}\n地点：${studio.name} ${c.room}`;
    }
    return `${time} ${name}\nStudents: ${names}\nVenue: ${studio.name} ${c.room}`;
  }).join('\n\n');

  if (language === 'zh') {
    return `${date}课程提醒 ☀️\n\n${classList}\n\n请大家提前 5 分钟到达 ❤️\n有事请提前请假 — Leah`;
  }
  return `${date} Class Reminders ☀️\n\n${classList}\n\nPlease arrive 5 minutes early ❤️\nLet me know if you can't make it — Leah`;
}
