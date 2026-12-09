import { useEffect, useState } from "react";
import "./schedule.css";

const FIELDS_COUNT = 6;
const STORAGE_KEY = "schedule-v2";

type Item = {
  id: string;
  cell: number;
  values: string[];
};

type Editor = { cell: number; itemId: string | "new" } | null;

type FormProps = {
  initial?: string[];
  onSave: (values: string[]) => void;
  onDelete?: () => void;
  onClose: () => void;
};

function Form({ initial, onSave, onDelete, onClose }: FormProps) {
  const [values, setValues] = useState<string[]>(initial ?? Array(FIELDS_COUNT).fill(""));

  const handleChange = (index: number, value: string) => {
    setValues((prev) => prev.map((v, i) => (i === index ? value : v)));
  };

  return (
    <div className="form" onClick={(e) => e.stopPropagation()}>
      <button onClick={onClose}>✕</button>
      <img alt="" />
      {values.map((value, i) => (
        <input
          key={i}
          type="text"
          value={value}
          onChange={(e) => handleChange(i, e.target.value)}
        />
      ))}
      <button onClick={() => onSave(values)}>Сохранить</button>
      {onDelete && <button onClick={onDelete}>Удалить</button>}
    </div>
  );
}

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

  const handleSave = (cell: number, itemId: string | "new", values: string[]) => {
    if (values.every((v) => v.trim() === "")) {
      setEditor(null);
      return;
    }

    setItems((prev) =>
      itemId === "new"
        ? [...prev, { id: crypto.randomUUID(), cell, values }]
        : prev.map((it) => (it.id === itemId ? { ...it, values } : it)),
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

          return (
            <div
              key={i}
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
              {cellItems.map((it) => (
                <div
                  key={it.id}
                  className={`preview ${dragId === it.id ? "dragging" : ""}`}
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
                      e.stopPropagation(); // не открывать форму
                      handleDelete(it.id);
                    }}
                  >
                    ✕
                  </button>

                  {/* все заполненные поля, каждое с новой строки */}
                  {it.values
                    .filter((v) => v.trim() !== "")
                    .map((v, k) => (
                      <div key={k} className="preview-line">
                        {v}
                      </div>
                    ))}
                </div>
              ))}

              {/* кнопка для добавления ещё одной записи в эту ячейку */}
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
                    editor.itemId === "new"
                      ? undefined
                      : items.find((it) => it.id === editor.itemId)?.values
                  }
                  onSave={(values) => handleSave(i, editor.itemId, values)}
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
