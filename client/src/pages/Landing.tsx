import { useTheme } from '../shared/useTheme';
import { Link } from 'react-router-dom';
import {
  Files,
  Sun,
  Moon,
  ArrowRight,
  Users,
  Shield,
  History,
  MessageSquare,
} from 'lucide-react';
import HeroWave from '../widgets/HeroWave';
import { Logo } from '../widgets/Logo';
export default function Landing() {
  const [dark, setDark] = useTheme();
  return (
    <div className="landing">
      <header>
        <Logo />
        <nav>
          <button
            className="landing-theme"
            aria-label={dark ? 'Включить светлую тему' : 'Включить тёмную тему'}
            title={dark ? 'Светлая тема' : 'Тёмная тема'}
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <a href="#features">Возможности</a>
          <Link to="/login">Войти</Link>
          <Link className="primary" to="/register">
            Начать работу <ArrowRight size={16} />
          </Link>
        </nav>
      </header>
      <main>
        <div className="hero-scene">
          <HeroWave />
          <section className="hero">
            <div className="hero-copy">
              <p className="subtle">Одно пространство для общей работы</p>
              <h1>
                Хорошие идеи
                <br />
                становятся общими.
              </h1>
              <p>
                Пишите, обсуждайте и создавайте документы вместе. От первого
                наброска до финальной версии — всё в CollabDocs.
              </p>
              <Link className="primary" to="/register">
                Создать рабочее пространство <ArrowRight size={18} />
              </Link>
              <p className="small">
                Локально. Без подписок. С вниманием к вашим данным.
              </p>
            </div>
            <div className="preview">
              <div className="previewbar">
                <Files size={18} /> Планы команды{' '}
                <span className="badge">Сохранено</span>
              </div>
              <article>
                <p className="subtle">Рабочие заметки</p>
                <h2>
                  Большое начинается
                  <br />с чистого листа
                </h2>
                <p>
                  Соберём идеи, определим главное и создадим что-то полезное
                  вместе.
                </p>
                <h3>Следующие шаги</h3>
                <ul>
                  <li>Обсудить концепцию</li>
                  <li>Разделить задачи</li>
                  <li>Поделиться результатом</li>
                </ul>
                <span className="caret">Анна</span>
              </article>
            </div>
          </section>
        </div>
        <section id="features" className="features">
          {[
            [
              Users,
              'Работайте одновременно',
              'Изменения объединяются в реальном времени.',
            ],
            [
              Shield,
              'Управляйте доступом',
              'Выбирайте, кто может читать, обсуждать и редактировать.',
            ],
            [
              MessageSquare,
              'Обсуждайте в контексте',
              'Комментарии и ответы рядом с документом.',
            ],
            [
              History,
              'Возвращайтесь к версиям',
              'Сохраняйте важные этапы вашей работы.',
            ],
          ].map(([Icon, title, text]) => {
            const I = Icon as typeof Users;
            return (
              <div key={String(title)}>
                <I />
                <h3>{String(title)}</h3>
                <p>{String(text)}</p>
              </div>
            );
          })}
        </section>
        <footer>
          <Logo />
          <p>Пространство, в котором удобно думать вместе.</p>
          <Link to="/register">Попробовать CollabDocs</Link>
        </footer>
      </main>
    </div>
  );
}
