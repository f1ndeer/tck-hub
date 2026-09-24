interface Msg {
  id: string;
  sender: 'me' | 'friend' | 'system';
  senderName: string;
  type: 'text' | 'image' | 'audio' | 'file' | 'music' | 'game';
  content: string;
  timestamp: number;
}

interface Props {
  messages: Msg[];
  onClose: () => void;
  onOpen: (url: string) => void;
}

export function Gallery({ messages, onClose, onOpen }: Props) {
  const photos = messages.filter((m) => m.type === 'image');

  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="sheet anim-slide-up"
        onClick={(e) => e.stopPropagation()}
        style={{ maxHeight: '85vh' }}
      >
        <div className="sheet-handle" />
        <div className="sheet-title">📷 Галерея ({photos.length})</div>
        {photos.length === 0 ? (
          <div className="empty-state" style={{ padding: 40 }}>
            <div className="desc">Пока нет фотографий</div>
          </div>
        ) : (
          <div className="gallery-grid">
            {photos.map((m) => (
              <div
                key={m.id}
                className="gallery-item"
                onClick={() => {
                  onOpen(m.content);
                  onClose();
                }}
              >
                <img src={m.content} alt="" loading="lazy" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}