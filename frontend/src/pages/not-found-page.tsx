import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-3xl font-semibold tracking-tight">Страница не найдена</h1>
      <p className="text-muted-foreground">Такого адреса нет. Проверьте ссылку.</p>
      <Button asChild variant="outline">
        <Link to="/">На главную</Link>
      </Button>
    </section>
  )
}
