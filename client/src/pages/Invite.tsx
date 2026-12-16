import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { errorText } from '../shared/errors';
import { useMutateMutation } from '../shared/api';
export default function Invite() {
  const navigate = useNavigate();
  const token = useLocation().pathname.split('/').pop();
  const [mutate, { isLoading }] = useMutateMutation();
  return (
    <div className="empty">
      <h1>Вас пригласили в документ</h1>
      <p>Примите приглашение, чтобы присоединиться к работе.</p>
      <button
        className="primary"
        disabled={isLoading}
        onClick={async () => {
          try {
            const result = (await mutate({
              url: `/invitations/${token}/accept`,
            }).unwrap()) as { documentId: string };
            navigate(`/documents/${result.documentId}`);
          } catch (e) {
            toast.error(errorText(e));
          }
        }}
      >
        Принять приглашение
      </button>
    </div>
  );
}
