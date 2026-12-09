import { useEffect, useState } from "react";
import "./schedule.css";

// поправьте пути под вашу структуру проекта
import { teacher_data, direction_data } from "./data/data";
import type { ITeacher } from "./model/model";

const STORAGE_KEY = "schedule-v4"; // новый формат (время начала/конца, цвет)

const COLORS = [
  { name: "Синий", value: "#1f4e8c" },
  { name: "Зелёный", value: "#1f6b4a" },
  { name: "Бирюзовый", value: "#1b6b73" },
  { name: "Фиолетовый", value: "#5b3a8c" },
  { name: "Оранжевый", value: "#a65a1c" },
  { name: "Красный", value: "#8b2635" },
  { name: "Серый", value: "#4a4a4a" },
];
const DEFAULT_COLOR = COLORS[0].value;

type Item = {
  id: string;
  cell: number;
  teacherId: number;
  timeStart: string;
  timeEnd: string;
  place: string;
  comment: string;
  extra: string; // зарезервировано под будущее поле
  color: string;
};

type Draft = Omit<Item, "id" | "cell" | "teacherId"> & {
  teacherId: number | null;
};

type Editor = { cell: number; itemId: string | "new" } | null;

const emptyDraft: Draft = {
  teacherId: null,
  timeStart: "",
  timeEnd: "",
  place: "",
  comment: "",
  extra: "",
  color: DEFAULT_COLOR,
};

const getTeacher = (id: number | null): ITeacher | undefined =>
  teacher_data.find((t) => t.id === id);

const getDirectionLabel = (slug: string) =>
  direction_data.find((d) => d.slug === slug)?.label ?? slug;

const formatTime = (start: string, end: string) =>
  start && end ? `${start} – ${end}` : start || end;

/* ---------- Фото педагога (или инициалы, если фото нет) ---------- */

function Avatar({ teacher, className = "" }: { teacher: ITeacher; className?: string }) {
  const [failed, setFailed] = useState(false);

  if (!teacher.photo || failed) {
    const initials = teacher.name
      .split(" ")
      .map((w) => w[0])
      .join("")
      .slice(0, 2);
    return <div className={`avatar avatar-empty ${className}`}>{initials}</div>;
  }

  return (
    <img
      className={`avatar ${className}`}
      src={teacher.photo}
      alt={teacher.name}
      onError={() => setFailed(true)}
    />
  );
}

/* ---------- Форма ---------- */

type FormProps = {
  initial?: Draft;
  onSave: (draft: Draft) => void;
  onDelete?: () => void;
  onClose: () => void;
};

function Form({ initial, onSave, onDelete, onClose }: FormProps) {
  const [draft, setDraft] = useState<Draft>(initial ?? emptyDraft);
  const teacher = getTeacher(draft.teacherId);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const timeInvalid =
    draft.timeStart !== "" && draft.timeEnd !== "" && draft.timeEnd <= draft.timeStart;

  const canSave = draft.teacherId !== null && !timeInvalid;

  return (
    <div className="form" onClick={(e) => e.stopPropagation()}>
      <button className="form-close" onClick={onClose}>
        ✕
      </button>

      {teacher && (
        <div className="form-photo">
          <Avatar teacher={teacher} className="avatar-form" />
        </div>
      )}

      <label>
        Педагог
        <select
          value={draft.teacherId ?? ""}
          onChange={(e) => set("teacherId", e.target.value ? Number(e.target.value) : null)}
        >
          <option value="">— выберите педагога —</option>
          {teacher_data.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>

      <label>
        Направление
        <input
          type="text"
          value={teacher ? getDirectionLabel(teacher.direction) : ""}
          placeholder="подставится автоматически"
          disabled
        />
      </label>

      <div className="form-row">
        <label>
          Начало
          <input
            type="time"
            value={draft.timeStart}
            onChange={(e) => set("timeStart", e.target.value)}
          />
        </label>
        <label>
          Конец
          <input
            type="time"
            value={draft.timeEnd}
            onChange={(e) => set("timeEnd", e.target.value)}
          />
        </label>
      </div>
      {timeInvalid && <div className="form-error">Конец должен быть позже начала</div>}

      <label>
        Место
        <input
          type="text"
          value={draft.place}
          placeholder="например: зал 1"
          onChange={(e) => set("place", e.target.value)}
        />
      </label>

      <label>
        Комментарий
        <input type="text" value={draft.comment} onChange={(e) => set("comment", e.target.value)} />
      </label>

      {/* резервное поле, назначение будет позже */}
      <label>
        Дополнительно
        <input type="text" value={draft.extra} onChange={(e) => set("extra", e.target.value)} />
      </label>

      <div className="form-colors">
        <span>Цвет</span>
        <div className="swatches">
          {COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              title={c.name}
              className={`swatch ${draft.color === c.value ? "active" : ""}`}
              style={{ background: c.value }}
              onClick={() => set("color", c.value)}
            />
          ))}
        </div>
      </div>

      <button onClick={() => onSave(draft)} disabled={!canSave}>
        Сохранить
      </button>
      {onDelete && <button onClick={onDelete}>Удалить</button>}
    </div>
  );
}

/* ---------- Расписание ---------- */

function Footer() {
  const [editor, setEditor] = useState<Editor>(null);
  const [items, setItems] = useState<Item[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCell, setOverCell] = useState<number | null>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const handleSave = (cell: number, itemId: string | "new", draft: Draft) => {
    if (draft.teacherId === null) return;

    const data = { ...draft, teacherId: draft.teacherId };

    setItems((prev) =>
      itemId === "new"
        ? [...prev, { id: crypto.randomUUID(), cell, ...data }]
        : prev.map((it) => (it.id === itemId ? { ...it, ...data } : it)),
    );
    setEditor(null);
  };

  const handleDelete = (itemId: string) => {
    setItems((prev) => prev.filter((it) => it.id !== itemId));
    setEditor(null);
  };

  const moveItem = (itemId: string, toCell: number) => {
    setItems((prev) => prev.map((it) => (it.id === itemId ? { ...it, cell: toCell } : it)));
  };

  const handleDrop = (toCell: number) => {
    if (dragId) moveItem(dragId, toCell);
    setDragId(null);
    setOverCell(null);
  };

  return (
    <main className="schedule">
      <section className="hermes_schedule">
        <div className="corner" />
        <div className="monday">Понедельник</div>
        <div className="tuesday">Вторник</div>
        <div className="wednesday">Среда</div>
        <div className="thursday">Четверг</div>
        <div className="friday">Пятница</div>
        <div className="saturday">Суббота</div>
        <div className="sunday">Воскресенье</div>
        <div className="div9">9</div>
        <div className="div10">10</div>
        <div className="div11">11</div>
        <div className="div12">12</div>
        <div className="div13">13</div>
        <div className="div14">14</div>
        <div className="div15">15</div>
        <div className="div16">16</div>
        <div className="div17">17</div>
        <div className="div18">18</div>

        {Array.from({ length: 70 }, (_, i) => {
          const cellItems = items.filter((it) => it.cell === i);
          const isOpen = editor?.cell === i;
          const editingItem =
            editor && editor.itemId !== "new"
              ? items.find((it) => it.id === editor.itemId)
              : undefined;

          return (
            <div
              key={i}
              // явная позиция: 7 колонок (со 2-й) и 10 строк (со 2-й)
              style={{
                gridRow: Math.floor(i / 7) + 2,
                gridColumn: (i % 7) + 2,
              }}
              className={[
                "cell",
                cellItems.length ? "filled" : "",
                overCell === i && dragId ? "drag-over" : "",
              ].join(" ")}
              onDragOver={(e) => {
                e.preventDefault();
                setOverCell(i);
              }}
              onDrop={() => handleDrop(i)}
              onClick={() => setEditor({ cell: i, itemId: "new" })}
            >
              {cellItems.map((it) => {
                const teacher = getTeacher(it.teacherId);
                if (!teacher) return null;

                const time = formatTime(it.timeStart, it.timeEnd);

                return (
                  <div
                    key={it.id}
                    className={`preview ${dragId === it.id ? "dragging" : ""}`}
                    style={{ background: it.color ?? DEFAULT_COLOR }}
                    draggable={editor === null}
                    onDragStart={() => setDragId(it.id)}
                    onDragEnd={() => {
                      setDragId(null);
                      setOverCell(null);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditor({ cell: i, itemId: it.id });
                    }}
                  >
                    <button
                      className="delete-btn"
                      title="Удалить"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(it.id);
                      }}
                    >
                      ✕
                    </button>

                    <div className="preview-head">
                      <Avatar teacher={teacher} className="avatar-lg" />
                      <div className="preview-name">{teacher.name}</div>
                      <div className="preview-direction">
                        {getDirectionLabel(teacher.direction)}
                      </div>
                    </div>

                    {time && <div className="preview-line">🕒 {time}</div>}
                    {it.place && <div className="preview-line">📍 {it.place}</div>}
                    {it.comment && <div className="preview-line preview-comment">{it.comment}</div>}
                  </div>
                );
              })}

              <button
                className="add-btn"
                title="Добавить запись"
                onClick={(e) => {
                  e.stopPropagation();
                  setEditor({ cell: i, itemId: "new" });
                }}
              >
                +
              </button>

              {isOpen && editor && (
                <Form
                  key={`${i}-${editor.itemId}`}
                  initial={
                    editingItem
                      ? {
                          teacherId: editingItem.teacherId,
                          timeStart: editingItem.timeStart,
                          timeEnd: editingItem.timeEnd,
                          place: editingItem.place,
                          comment: editingItem.comment,
                          extra: editingItem.extra,
                          color: editingItem.color ?? DEFAULT_COLOR,
                        }
                      : undefined
                  }
                  onSave={(draft) => handleSave(i, editor.itemId, draft)}
                  onDelete={
                    editor.itemId === "new"
                      ? undefined
                      : () => handleDelete(editor.itemId as string)
                  }
                  onClose={() => setEditor(null)}
                />
              )}
            </div>
          );
        })}
      </section>
    </main>
  );
}

export default Footer;
