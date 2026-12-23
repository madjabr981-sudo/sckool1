import {Calendar, Check, MessageSquare, Plus, Send} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {Meeting, SchoolDatabase, SmartMessage, UserRole} from '../types.ts';
import {Modal} from './Modal.tsx';

interface CommsMeetingsViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  onCreateMessage: (payload: Omit<SmartMessage, 'id' | 'createdAt'>) => Promise<void>;
  onCreateMeeting: (payload: Omit<Meeting, 'id' | 'status'>) => Promise<void>;
  onUpdateMeeting: (id: string, status: Meeting['status']) => Promise<void>;
}

export function CommsMeetingsView({
  data,
  selectedBranchId,
  onCreateMessage,
  onCreateMeeting,
  onUpdateMeeting,
}: CommsMeetingsViewProps) {
  const [tab, setTab] = useState<'messages' | 'meetings'>('messages');
  const [channelFilter, setChannelFilter] = useState<'all' | SmartMessage['channel']>('all');
  const [msgModal, setMsgModal] = useState(false);
  const [mtgModal, setMtgModal] = useState(false);

  // Message state
  const [senderName, setSenderName] = useState('الإدارة الأكاديمية');
  const [senderRole, setSenderRole] = useState<UserRole>('branch_manager');
  const [recipientLabel, setRecipientLabel] = useState('');
  const [channel, setChannel] = useState<SmartMessage['channel']>('chat');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  // Meeting state
  const [mtgBranchId, setMtgBranchId] = useState(data.branches[0]?.id ?? '');
  const [mtgTitle, setMtgTitle] = useState('');
  const [hostName, setHostName] = useState(data.teachers[0]?.fullName ?? '');
  const [participantName, setParticipantName] = useState(data.students[0]?.guardianName ?? '');
  const [mtgDate, setMtgDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [mtgTime, setMtgTime] = useState('16:30');
  const [mtgNotes, setMtgNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const visibleMessages = useMemo(() => {
    return data.messages.filter((m) => {
      if (selectedBranchId !== 'all' && m.branchId !== 'all' && m.branchId !== selectedBranchId) {
        return false;
      }
      if (channelFilter !== 'all' && m.channel !== channelFilter) return false;
      return true;
    });
  }, [data.messages, selectedBranchId, channelFilter]);

  const visibleMeetings = useMemo(
    () =>
      data.meetings.filter((m) => selectedBranchId === 'all' || m.branchId === selectedBranchId),
    [data.meetings, selectedBranchId],
  );

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onCreateMessage({
        branchId: selectedBranchId === 'all' ? 'all' : selectedBranchId,
        senderName,
        senderRole,
        recipientLabel,
        channel,
        subject,
        body,
      });
      setMsgModal(false);
      setSubject('');
      setBody('');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateMeeting(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onCreateMeeting({
        branchId: mtgBranchId,
        title: mtgTitle,
        hostName,
        participantName,
        date: mtgDate,
        time: mtgTime,
        notes: mtgNotes,
      });
      setMtgModal(false);
      setMtgTitle('');
      setMtgNotes('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">التواصل الذكي والاجتماعات</h2>
          <p className="text-xs text-slate-500">
            المراسلات بين الإدارة والمعلمين وأولياء الأمور، الإشعارات الآلية الفورية، وجدولة اللقاءات
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setTab('messages')}
              className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'messages' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              سجل التواصل والإشعارات
            </button>
            <button
              type="button"
              onClick={() => setTab('meetings')}
              className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'meetings' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              الاجتماعات والمواعيد
            </button>
          </div>

          <button
            type="button"
            onClick={() => (tab === 'messages' ? setMsgModal(true) : setMtgModal(true))}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>{tab === 'messages' ? 'رسالة / بث جديد' : 'حجز اجتماع'}</span>
          </button>
        </div>
      </div>

      {tab === 'messages' && (
        <div className="space-y-4">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1.5 w-fit">
            {(
              [
                ['all', 'الكل'],
                ['chat', 'محادثات مباشرة'],
                ['alert', 'إشعارات آلية فورية'],
                ['broadcast', 'رسائل جماعية'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setChannelFilter(key)}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  channelFilter === key
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
            {visibleMessages.map((msg) => (
              <div key={msg.id} className="p-5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-blue-700" />
                    <span className="font-bold text-slate-900">{msg.subject}</span>
                    <span
                      className={`font-semibold ${
                        msg.channel === 'alert'
                          ? 'text-amber-700'
                          : msg.channel === 'broadcast'
                            ? 'text-indigo-700'
                            : 'text-teal-700'
                      }`}
                    >
                      ·{' '}
                      {msg.channel === 'alert'
                        ? 'إشعار فوري'
                        : msg.channel === 'broadcast'
                          ? 'رسالة جماعية'
                          : 'محادثة'}
                    </span>
                  </div>
                  <span className="font-mono-nums text-slate-400">{msg.createdAt}</span>
                </div>
                <p className="mt-2 leading-relaxed text-slate-700">{msg.body}</p>
                <p className="mt-2 text-[11px] text-slate-500">
                  من: <strong className="text-slate-800">{msg.senderName}</strong> · إلى:{' '}
                  <strong className="text-slate-800">{msg.recipientLabel}</strong>
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'meetings' && (
        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {visibleMeetings.map((mtg) => (
            <div key={mtg.id} className="flex flex-wrap items-center justify-between gap-4 p-5 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-blue-700" />
                  <p className="text-sm font-bold text-slate-900">{mtg.title}</p>
                </div>
                <p className="text-slate-600">
                  المستضيف: {mtg.hostName} · المشارك: {mtg.participantName}
                </p>
                {mtg.notes && <p className="text-slate-500">ملاحظات: {mtg.notes}</p>}
              </div>

              <div className="flex items-center gap-3">
                <div className="text-end font-mono-nums">
                  <p className="font-semibold text-slate-900">{mtg.date}</p>
                  <p className="text-slate-500">{mtg.time}</p>
                </div>
                {mtg.status === 'scheduled' ? (
                  <button
                    type="button"
                    onClick={() => void onUpdateMeeting(mtg.id, 'completed')}
                    className="inline-flex items-center gap-1 rounded border border-teal-700 px-2.5 py-1 font-semibold text-teal-800 hover:bg-teal-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>إتمام الاجتماع</span>
                  </button>
                ) : (
                  <span className="font-semibold text-teal-700">مكتمل</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={msgModal} title="إرسال رسالة ذكية أو بث جماعي" onClose={() => setMsgModal(false)}>
        <form onSubmit={handleSendMessage} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">نوع الإرسال</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as SmartMessage['channel'])}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="chat">محادثة مباشرة</option>
                <option value="broadcast">رسالة جماعية لصف / شعبة</option>
                <option value="alert">تنبيه فوري</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">المرسل</label>
              <input
                type="text"
                required
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              المستلم (ولي أمر، معلم، أو صف دراسي)
            </label>
            <input
              type="text"
              required
              value={recipientLabel}
              onChange={(e) => setRecipientLabel(e.target.value)}
              placeholder="مثال: أولياء أمور الصف الثاني الثانوي"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">الموضوع</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">نص الرسالة</label>
            <textarea
              required
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setMsgModal(false)}
              className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Send className="h-3.5 w-3.5" />
              <span>إرسال</span>
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={mtgModal} title="جدولة اجتماع مع ولي أمر أو معلم" onClose={() => setMtgModal(false)}>
        <form onSubmit={handleCreateMeeting} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">عنوان الاجتماع</label>
            <input
              type="text"
              required
              value={mtgTitle}
              onChange={(e) => setMtgTitle(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">المضيف (المدير/المعلم)</label>
              <input
                type="text"
                required
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">المشارك / ولي الأمر</label>
              <input
                type="text"
                required
                value={participantName}
                onChange={(e) => setParticipantName(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">الفرع</label>
              <select
                value={mtgBranchId}
                onChange={(e) => setMtgBranchId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                {data.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.city}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">التاريخ</label>
              <input
                type="date"
                required
                value={mtgDate}
                onChange={(e) => setMtgDate(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">الوقت</label>
              <input
                type="time"
                required
                value={mtgTime}
                onChange={(e) => setMtgTime(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">جدول الأعمال</label>
            <input
              type="text"
              value={mtgNotes}
              onChange={(e) => setMtgNotes(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setMtgModal(false)}
              className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              تأكيد الموعد
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
