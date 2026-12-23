import {BookMarked, Plus, RotateCcw, Search} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {LibraryBook, SchoolDatabase} from '../types.ts';
import {Modal} from './Modal.tsx';

interface LibraryViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  onCreateBook: (payload: {
    title: string;
    author: string;
    subject: string;
    stage: string;
    branchId: string;
    totalCopies: number;
  }) => Promise<void>;
  onBorrowOrReturn: (bookId: string, studentId?: string | null) => Promise<void>;
}

export function LibraryView({
  data,
  selectedBranchId,
  onCreateBook,
  onBorrowOrReturn,
}: LibraryViewProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [borrowBook, setBorrowBook] = useState<LibraryBook | null>(null);
  const [borrowStudentId, setBorrowStudentId] = useState(data.students[0]?.id ?? '');

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [subject, setSubject] = useState('العلوم');
  const [stage, setStage] = useState('الثانوية');
  const [branchId, setBranchId] = useState(data.branches[0]?.id ?? '');
  const [totalCopies, setTotalCopies] = useState('10');
  const [submitting, setSubmitting] = useState(false);

  const studentNameById = useMemo(
    () => new Map(data.students.map((s) => [s.id, s.fullName])),
    [data.students],
  );
  const branchNameById = useMemo(
    () => new Map(data.branches.map((b) => [b.id, b.city])),
    [data.branches],
  );

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.libraryBooks.filter((b) => {
      if (selectedBranchId !== 'all' && b.branchId !== selectedBranchId) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.barcode.toLowerCase().includes(q) ||
        b.subject.toLowerCase().includes(q)
      );
    });
  }, [data.libraryBooks, search, selectedBranchId]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onCreateBook({
        title,
        author,
        subject,
        stage,
        branchId,
        totalCopies: Number(totalCopies) || 5,
      });
      setModalOpen(false);
      setTitle('');
      setAuthor('');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmBorrow() {
    if (!borrowBook || !borrowStudentId) return;
    setSubmitting(true);
    try {
      await onBorrowOrReturn(borrowBook.id, borrowStudentId);
      setBorrowBook(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">المكتبة الرقمية والمراجع التعليمية</h2>
          <p className="text-xs text-slate-500">
            تصنيف الكتب والمراجع بالباركود وإدارة الإعارة والإرجاع الإلكتروني
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setBranchId(selectedBranchId !== 'all' ? selectedBranchId : (data.branches[0]?.id ?? ''));
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>إضافة مرجع / كتاب</span>
        </button>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-3">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالعنوان، المؤلف، المادة، أو الباركود..."
            className="w-full rounded-md border border-slate-300 py-2 ps-9 pe-3 text-xs focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3">الباركود</th>
                <th className="px-4 py-3">العنوان والمؤلف</th>
                <th className="px-4 py-3">المادة والمرحلة</th>
                <th className="px-4 py-3">الفرع</th>
                <th className="px-4 py-3">النسخ المتاحة</th>
                <th className="px-4 py-3">حالة الإعارة</th>
                <th className="px-5 py-3 text-end">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredBooks.map((book) => (
                <tr key={book.id} className="hover:bg-blue-50/20">
                  <td className="px-5 py-3 font-mono-nums text-xs font-semibold text-blue-700">
                    {book.barcode}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{book.title}</p>
                    <p className="text-xs text-slate-500">{book.author}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {book.subject} · {book.stage}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {branchNameById.get(book.branchId) ?? '—'}
                  </td>
                  <td className="px-4 py-3 font-mono-nums text-xs font-semibold text-slate-900">
                    {book.availableCopies} / {book.totalCopies}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {book.borrowedByStudentId ? (
                      <div>
                        <p className="font-semibold text-amber-700">
                          معار إلى: {studentNameById.get(book.borrowedByStudentId) ?? 'طالب'}
                        </p>
                        <p className="font-mono-nums text-[11px] text-slate-500">
                          الإرجاع: {book.dueDate}
                        </p>
                      </div>
                    ) : (
                      <span className="font-semibold text-teal-700">متاح للإعارة</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-end">
                    {book.borrowedByStudentId ? (
                      <button
                        type="button"
                        onClick={() => void onBorrowOrReturn(book.id, null)}
                        className="inline-flex items-center gap-1 rounded border border-teal-700 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>إرجاع</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setBorrowBook(book);
                          setBorrowStudentId(data.students[0]?.id ?? '');
                        }}
                        className="inline-flex items-center gap-1 rounded border border-blue-700 px-2.5 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-50"
                      >
                        <BookMarked className="h-3.5 w-3.5" />
                        <span>إعارة لطالب</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} title="إضافة كتاب / مرجع جديد" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">عنوان الكتاب</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">المؤلف</label>
              <input
                type="text"
                required
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">المادة</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">المرحلة</label>
              <input
                type="text"
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">الفرع</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              >
                {data.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.city}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">النسخ</label>
              <input
                type="number"
                min={1}
                value={totalCopies}
                onChange={(e) => setTotalCopies(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              حفظ الكتاب
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(borrowBook)}
        title={borrowBook ? `إعارة: ${borrowBook.title}` : ''}
        onClose={() => setBorrowBook(null)}
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">الطالب المستعير</label>
            <select
              value={borrowStudentId}
              onChange={(e) => setBorrowStudentId(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            >
              {data.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.studentCode})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setBorrowBook(null)}
              className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              إلغاء
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirmBorrow()}
              className="rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              تأكيد الإعارة (14 يوماً)
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
