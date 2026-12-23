import {Building2, CheckCheck, Eye, Plus, Trash2} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  ANNOUNCEMENT_AUDIENCE_LABEL,
  ANNOUNCEMENT_CATEGORY_LABEL,
  USER_ROLE_LABEL,
} from '../lib/api.ts';
import type {
  Announcement,
  AnnouncementAudience,
  AnnouncementCategory,
  AnnouncementPriority,
  SchoolDatabase,
  UserRole,
} from '../types.ts';
import {Modal} from './Modal.tsx';

interface AnnouncementsViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  activeRole?: UserRole;
  onCreateAnnouncement: (payload: Omit<Announcement, 'id' | 'createdAt'>) => Promise<void>;
  onMarkAnnouncementRead: (id: string, reader: string) => Promise<void>;
  onDeleteAnnouncement: (id: string) => Promise<void>;
}

export function AnnouncementsView({
  data,
  selectedBranchId,
  activeRole = 'super_admin',
  onCreateAnnouncement,
  onMarkAnnouncementRead,
  onDeleteAnnouncement,
}: AnnouncementsViewProps) {
  const [audienceFilter, setAudienceFilter] = useState<'all_filter' | AnnouncementAudience>('all_filter');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AnnouncementCategory>('all');
  const [expandedReadersId, setExpandedReadersId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [branchId, setBranchId] = useState('all');
  const [audience, setAudience] = useState<AnnouncementAudience>('all');
  const [category, setCategory] = useState<AnnouncementCategory>('general');
  const [targetGradeSection, setTargetGradeSection] = useState('');
  const [targetSubject, setTargetSubject] = useState('');
  const [priority, setPriority] = useState<AnnouncementPriority>('normal');
  const [author, setAuthor] = useState('الإدارة الأكاديمية المركزية');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const currentReaderName = USER_ROLE_LABEL[activeRole];

  const branchNameById = useMemo(
    () => new Map(data.branches.map((b) => [b.id, b.name])),
    [data.branches],
  );

  const visibleAnnouncements = useMemo(() => {
    return data.announcements.filter((a) => {
      if (selectedBranchId !== 'all' && a.branchId !== 'all' && a.branchId !== selectedBranchId) {
        return false;
      }
      if (audienceFilter !== 'all_filter' && a.audience !== audienceFilter) return false;
      if (categoryFilter !== 'all' && (a.category ?? 'general') !== categoryFilter) return false;
      return true;
    });
  }, [data.announcements, selectedBranchId, audienceFilter, categoryFilter]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      await onCreateAnnouncement({
        title,
        body,
        branchId,
        audience,
        category,
        targetGradeSection: targetGradeSection.trim() || undefined,
        targetSubject: targetSubject.trim() || undefined,
        priority,
        author,
      });
      setModalOpen(false);
      setTitle('');
      setBody('');
      setTargetGradeSection('');
      setTargetSubject('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر نشر التعميم.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            التعاميم، الإشعارات المدرسية، وتأكيد الاستلام
          </h2>
          <p className="text-xs text-slate-500">
            10 تصنيفات دقيقة حسب الصف والشعبة والمادة مع توثيق وقت الإرسال وسجل القراءة
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setBranchId(selectedBranchId !== 'all' ? selectedBranchId : 'all');
            setFormError('');
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>نشر إشعار أو تعميم جديد</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-2.5">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              ['all_filter', 'جميع الفئات'],
              ['all', 'عام للجميع'],
              ['parents', 'أولياء الأمور'],
              ['teachers', 'الكادر التعليمي'],
              ['students', 'الطلاب'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setAudienceFilter(key)}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                audienceFilter === key
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | AnnouncementCategory)}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
          aria-label="تصفية حسب نوع الإشعار"
        >
          <option value="all">كل التصنيفات (10)</option>
          {(Object.keys(ANNOUNCEMENT_CATEGORY_LABEL) as AnnouncementCategory[]).map((cat) => (
            <option key={cat} value={cat}>
              {ANNOUNCEMENT_CATEGORY_LABEL[cat]}
            </option>
          ))}
        </select>
      </div>

      <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
        {visibleAnnouncements.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-900">لا توجد تعاميم أو إشعارات في هذا القسم</p>
            <p className="mt-1 text-xs text-slate-500">انشر إشعاراً جديداً موجهاً للصف أو الشعبة أو أولياء الأمور.</p>
          </div>
        ) : (
          visibleAnnouncements.map((item) => {
            const cat = item.category ?? 'general';
            const readers = item.readBy ?? [];
            const alreadyRead = readers.includes(currentReaderName);
            const schoolName =
              item.branchId === 'all' ? 'جميع المدارس' : (branchNameById.get(item.branchId) ?? 'المدرسة');

            return (
              <article key={item.id} className="p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        <Building2 className="h-3 w-3 text-blue-700" />
                        <span>{schoolName}</span>
                      </span>
                      <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                        {ANNOUNCEMENT_CATEGORY_LABEL[cat]}
                      </span>
                      {item.targetGradeSection && (
                        <span className="rounded border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                          {item.targetGradeSection}
                        </span>
                      )}
                      {item.targetSubject && (
                        <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          المادة: {item.targetSubject}
                        </span>
                      )}
                      {item.priority === 'important' && (
                        <span className="text-xs font-bold text-rose-700">· عاجل ومهم</span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                    <p className="max-w-3xl text-xs leading-relaxed text-slate-600">{item.body}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void onDeleteAnnouncement(item.id)}
                    className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700 shrink-0"
                    title="حذف التعميم"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>المرسل: {item.author}</span>
                    <span>· الفئة: {ANNOUNCEMENT_AUDIENCE_LABEL[item.audience]}</span>
                    <span className="font-mono-nums">
                      · {item.createdAt} {item.sentAtTime ? `الساعة ${item.sentAtTime}` : ''}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedReadersId((prev) => (prev === item.id ? null : item.id))
                      }
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Eye className="h-3 w-3 text-blue-700" />
                      <span>
                        قرأه: <strong className="font-mono-nums">{readers.length}</strong>
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={alreadyRead}
                      onClick={() => void onMarkAnnouncementRead(item.id, currentReaderName)}
                      className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-semibold ${
                        alreadyRead
                          ? 'border-teal-200 bg-teal-50 text-teal-800'
                          : 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100'
                      }`}
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      <span>{alreadyRead ? 'تم تأكيد القراءة' : 'تأكيد القراءة والاستلام'}</span>
                    </button>
                  </div>
                </div>

                {expandedReadersId === item.id && (
                  <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-700">
                    {readers.length === 0 ? (
                      <span>لم يؤكد أحد القراءة حتى الآن.</span>
                    ) : (
                      <span>المستلمون المؤكدون: {readers.join(' · ')}</span>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      <Modal open={modalOpen} title="نشر إشعار أو تعميم مدرسي" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {formError && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-700">
              {formError}
            </p>
          )}
          <div>
            <label className="mb-1 block font-semibold text-slate-700">عنوان الإشعار / التعميم</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: جدول الامتحان الشهري أو واجب الرياضيات"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">نوع الإشعار (10 فئات)</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2"
              >
                {(Object.keys(ANNOUNCEMENT_CATEGORY_LABEL) as AnnouncementCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {ANNOUNCEMENT_CATEGORY_LABEL[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">الأولوية</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as AnnouncementPriority)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2"
              >
                <option value="normal">اعتيادي</option>
                <option value="important">عاجل ومهم</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">الصف / الشعبة (اختياري)</label>
              <input
                type="text"
                value={targetGradeSection}
                onChange={(e) => setTargetGradeSection(e.target.value)}
                placeholder="مثال: الصف العاشر - شعبة أ"
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">المادة (اختياري)</label>
              <input
                type="text"
                value={targetSubject}
                onChange={(e) => setTargetSubject(e.target.value)}
                placeholder="مثال: الفيزياء"
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">نص الإشعار</label>
            <textarea
              required
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="اكتب تفاصيل التعميم الإداري أو الأكاديمي..."
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">المدرسة المستهدفة</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2"
              >
                <option value="all">جميع المدارس</option>
                {data.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">الفئة المستهدفة</label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as AnnouncementAudience)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2"
              >
                <option value="all">الجميع</option>
                <option value="parents">أولياء الأمور</option>
                <option value="teachers">الكادر التعليمي</option>
                <option value="students">الطلاب</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">الجهة المصدرة</label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {submitting ? 'جاري النشر...' : 'نشر الإشعار'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
