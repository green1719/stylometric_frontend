import { useEffect, useState } from 'react'
import { Alert, Button, Container, Form, Spinner } from 'react-bootstrap'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import { createStylometryDraft, loadStylometryDraft, publishStylometryDraft } from '../features/samples/samplesThunks'
import defaultImage from '../assets/default-image.svg'
import { proxyMediaUrl } from '../shared/media/proxyMediaUrl'

export function AddSamplePage() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const { status: authStatus } = useAppSelector((state) => state.auth)
  const { draft, error } = useAppSelector((state) => state.samples)
  const isInteractionBlocked = useAppSelector((state) => state.ui.isInteractionBlocked)
  const [author, setAuthor] = useState('')
  const [description, setDescription] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [video, setVideo] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [videoPreview, setVideoPreview] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!image) { setImagePreview(null); return }
    const url = URL.createObjectURL(image)
    setImagePreview(url)
    return () => URL.revokeObjectURL(url)
  }, [image])

  useEffect(() => {
    if (!video) { setVideoPreview(null); return }
    const url = URL.createObjectURL(video)
    setVideoPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [video])

  useEffect(() => {
    if (authStatus === 'authenticated') void dispatch(loadStylometryDraft())
  }, [authStatus, dispatch])

  if (authStatus !== 'authenticated') return <Navigate to="/login" replace />

  async function publishSample(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!image || !video || isSubmitting) return
    setIsSubmitting(true)
    try {
      await dispatch(createStylometryDraft({ author, description, image, video })).unwrap()
      await dispatch(publishStylometryDraft()).unwrap()
      navigate('/grid', { replace: true })
    } catch {
      // Redux показывает ошибку. Если загрузка успела завершиться, публикацию можно повторить.
    } finally {
      setIsSubmitting(false)
    }
  }

  async function publishDraft() {
    try {
      await dispatch(publishStylometryDraft()).unwrap()
      navigate('/grid', { replace: true })
    } catch {
      // The server message is already placed in Redux and rendered below.
    }
  }

  return (
    <Container className="page-content add-page">
      <header className="page-header"><h1>Добавить образец</h1><p>Укажите автора и текст, добавьте изображение и видео, затем опубликуйте образец.</p></header>
      {draft
        ? <section className="draft-ready" aria-live="polite">
            <strong>Образец «{draft.author}» загружен и ожидает публикации.</strong>
            <Form className="draft-preview">
              <Form.Group controlId="saved-draft-author"><Form.Label>Автор текста</Form.Label><Form.Control value={draft.author} readOnly /></Form.Group>
              <Form.Group controlId="saved-draft-description"><Form.Label>Текстовый отрывок</Form.Label><Form.Control as="textarea" rows={4} value={draft.excerpt} readOnly /></Form.Group>
              <div className="upload-preview"><img src={proxyMediaUrl(draft.imageUrl) || defaultImage} alt={`Иллюстрация к образцу ${draft.author}`} />{draft.videoUrl && <video src={proxyMediaUrl(draft.videoUrl)} controls playsInline aria-label={`Видео к образцу ${draft.author}`} />}</div>
            </Form>
            {error && <Alert variant="danger" className="mb-0">{error}</Alert>}
            <Button onClick={() => void publishDraft()} disabled={isInteractionBlocked}>{isInteractionBlocked && <Spinner size="sm" aria-hidden="true" />} Опубликовать образец</Button>
          </section>
        : <Form className="auth-form" onSubmit={publishSample}>
            <Form.Group controlId="sample-author"><Form.Label>Автор текста</Form.Label><Form.Control value={author} onChange={(event) => setAuthor(event.target.value)} required disabled={isInteractionBlocked} /></Form.Group>
            <Form.Group controlId="sample-description"><Form.Label>Текстовый отрывок</Form.Label><Form.Control as="textarea" rows={5} value={description} onChange={(event) => setDescription(event.target.value)} required disabled={isInteractionBlocked} /></Form.Group>
            <Form.Group controlId="sample-image"><Form.Label>Изображение образца</Form.Label><Form.Control type="file" accept="image/*" onChange={(event) => setImage((event.target as HTMLInputElement).files?.[0] ?? null)} required disabled={isInteractionBlocked || isSubmitting} /></Form.Group>
            <Form.Group controlId="sample-video"><Form.Label>Видео образца</Form.Label><Form.Control type="file" accept="video/*" onChange={(event) => setVideo((event.target as HTMLInputElement).files?.[0] ?? null)} required disabled={isInteractionBlocked || isSubmitting} /></Form.Group>
            {(imagePreview || videoPreview) && <div className="upload-preview" aria-label="Предпросмотр медиафайлов">{imagePreview && <img src={imagePreview} alt="Выбранная иллюстрация" />}{videoPreview && <video src={videoPreview} controls playsInline aria-label="Выбранное видео" />}</div>}
            {error && <Alert variant="danger" className="mb-0">{error}</Alert>}
            <Button type="submit" disabled={isInteractionBlocked || isSubmitting}>{(isInteractionBlocked || isSubmitting) && <Spinner size="sm" aria-hidden="true" />} {isSubmitting ? 'Публикация…' : 'Опубликовать образец'}</Button>
          </Form>}
    </Container>
  )
}
