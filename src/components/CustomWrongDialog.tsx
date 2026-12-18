import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, ClipboardEvent, DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { getTemplateMatchMeta } from '../data/templateMatchMeta';
import { useQuestionBank } from '../hooks/useQuestionBank';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import { compressQuestionImage } from '../lib/imageCompress';
import {
  collectReferencedImageIds,
  deleteCustomImage,
  saveCustomImage,
} from '../lib/imageStore';
import { matchQuestionTemplates } from '../lib/modelMatcher';
import type { ModelMatchCandidate } from '../lib/modelMatcher';
import { getQuestionRecognizer } from '../lib/questionRecognizer';
import type { RecognitionResult } from '../lib/questionRecognizer';
import {
  MAX_CUSTOM_SOURCE_LENGTH,
  MAX_CUSTOM_STEM_LENGTH,
  MAX_CUSTOM_WRONG_ANSWER_LENGTH,
  MAX_NOTE_LENGTH,
  validateNewWrongQuestion,
} from '../lib/reviewFlow';
import { screeningStore } from '../lib/screeningStore';
import { wrongQuestionStore } from '../lib/wrongQuestionStore';
import type { PhysicsModule } from '../types/question';
import type { ModelMatchMethod, WrongQuestion } from '../types/wrongQuestion';
import { Button } from './Button';
import { ImageUploadField } from './customWrong/ImageUploadField';
import type { PendingImage } from './customWrong/ImageUploadField';
import { TemplatePicker } from './customWrong/TemplatePicker';
import { Modal } from './Modal';

export interface CustomWrongSavedMeta {
  readonly edited: boolean;
  readonly templateChanged: boolean;
}

interface CustomWrongDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  /** 传入已有自有错题时进入「编辑 / 改挂模型」模式，否则为新建录入模式。 */
  readonly editingRecord?: WrongQuestion | null;
  readonly onSaved?: (recordId: string, templateId: string, meta: CustomWrongSavedMeta) => void;
}

function formatKb(bytes: number): number {
  return Math.max(1, Math.round(bytes / 1024));
}

function safeCreateObjectUrl(blob: Blob): string {
  if (typeof URL.createObjectURL !== 'function') {
    return '';
  }
  try {
    return URL.createObjectURL(blob);
  } catch {
    return '';
  }
}

/**
 * 自有错题录入弹窗：
 * 1. 支持录入个人试卷/练习册原题（文字、来源、截图/拍照压缩存 IndexedDB）；
 * 2. 通过可插拔识别与特征词匹配引擎实时推荐同型题模型（预留给下阶段 OCR / 视觉识别）；
 * 3. 也支持按物理模块与关键词手动浏览挂靠全部题模型。
 */
export function CustomWrongDialog({
  open,
  onClose,
  editingRecord = null,
  onSaved,
}: CustomWrongDialogProps) {
  const isEditing = Boolean(editingRecord?.customQuestion);
  const navigate = useNavigate();
  const { bank } = useQuestionBank();
  const { records } = useWrongQuestions();
  const sourceInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const openRef = useRef(open);
  const uploadSeqRef = useRef(0);
  const userPickedManuallyRef = useRef(false);

  const [sourceLabel, setSourceLabel] = useState('');
  const [stemText, setStemText] = useState('');
  const [myWrongAnswer, setMyWrongAnswer] = useState('');
  const [note, setNote] = useState('');
  const [pendingImage, setPendingImage] = useState<PendingImage | null>(null);
  const [retainedImageId, setRetainedImageId] = useState<string | null>(null);
  const [imageProcessing, setImageProcessing] = useState(false);
  const [isDragActive, setIsDragActive] = useState(false);
  const [imageRecognition, setImageRecognition] = useState<RecognitionResult | null>(null);

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [matchMethod, setMatchMethod] = useState<ModelMatchMethod>('manual');
  const [selectedCandidate, setSelectedCandidate] = useState<ModelMatchCandidate | null>(null);
  const [preservedMatchMeta, setPreservedMatchMeta] = useState<{
    readonly confidence?: number;
    readonly terms?: readonly string[];
  } | null>(null);

  const [moduleFilter, setModuleFilter] = useState<PhysicsModule | 'all'>('all');
  const [manualQuery, setManualQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedRecord, setSavedRecord] = useState<{
    readonly id: string;
    readonly templateId: string;
    readonly title: string;
  } | null>(null);

  useLayoutEffect(() => {
    openRef.current = open;
  }, [open]);

  // 打开弹窗时初始化表单（新建清空 / 编辑回填）；递增序号使前一次未完成的异步压缩自动失效
  useEffect(() => {
    uploadSeqRef.current += 1;
    if (!open) {
      setImageProcessing(false);
      return;
    }
    const existing = editingRecord?.customQuestion;
    if (editingRecord && existing) {
      userPickedManuallyRef.current = true;
      setSourceLabel(existing.sourceLabel);
      setStemText(existing.stemText);
      setMyWrongAnswer(existing.myWrongAnswer ?? '');
      setNote(editingRecord.note);
      setPendingImage(null);
      setRetainedImageId(existing.imageId ?? null);
      setImageProcessing(false);
      setIsDragActive(false);
      setImageRecognition(null);
      setSelectedTemplateId(editingRecord.templateId);
      setMatchMethod(existing.matchMethod);
      setSelectedCandidate(null);
      setPreservedMatchMeta({
        confidence: existing.matchConfidence,
        terms: existing.matchedTerms,
      });
      setModuleFilter('all');
      setManualQuery('');
      setSaving(false);
      setError(null);
      setSavedRecord(null);
      return;
    }
    userPickedManuallyRef.current = false;
    setSourceLabel('');
    setStemText('');
    setMyWrongAnswer('');
    setNote('');
    setPendingImage(null);
    setRetainedImageId(null);
    setImageProcessing(false);
    setIsDragActive(false);
    setImageRecognition(null);
    setSelectedTemplateId('');
    setMatchMethod('manual');
    setSelectedCandidate(null);
    setPreservedMatchMeta(null);
    setModuleFilter('all');
    setManualQuery('');
    setSaving(false);
    setError(null);
    setSavedRecord(null);
  }, [open, editingRecord]);

  // 单一职责管理 ObjectURL 释放，避免 StrictMode 重复 revoke 或内存泄漏
  useEffect(() => {
    const previewUrl = pendingImage?.previewUrl;
    return () => {
      if (previewUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [pendingImage]);

  // 仅在上传/更换图片时触发一次异步识别并缓存结果，打字不重复调用图片 OCR
  useEffect(() => {
    if (!open || !pendingImage) {
      setImageRecognition(null);
      return;
    }
    let cancelled = false;
    const provider = getQuestionRecognizer();
    provider
      .recognize({
        imageBlob: pendingImage.blob,
        fileName: pendingImage.fileName,
      })
      .then((result) => {
        if (!cancelled) {
          setImageRecognition(result);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setImageRecognition(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, pendingImage]);

  // 同步结合用户输入文本与已缓存的图片识别结果，实时计算推荐题型
  const { candidates, suggestedMethod, recognizerNotice } = useMemo(() => {
    const trimmed = stemText.trim();
    const extracted = imageRecognition?.extractedText?.trim() ?? '';
    const combinedText = [trimmed, extracted].filter(Boolean).join(' ');
    const matched = combinedText
      ? matchQuestionTemplates(
          {
            text: combinedText,
            extraKeywords: imageRecognition?.extractedKeywords,
            moduleHint: imageRecognition?.detectedModule,
            hasImage: Boolean(pendingImage || retainedImageId),
            limit: 4,
          },
          bank,
        )
      : [];

    const provider = getQuestionRecognizer();
    const method: ModelMatchMethod =
      pendingImage && provider.supportsImageOcr && imageRecognition?.status === 'ready'
        ? 'auto_recognized'
        : 'keyword_suggested';
    const notice = !trimmed && imageRecognition?.notice ? imageRecognition.notice : null;

    return {
      candidates: matched,
      suggestedMethod: method,
      recognizerNotice: notice,
    };
  }, [stemText, imageRecognition, pendingImage, retainedImageId, bank]);

  // 未手动改选时：首条达高匹配自动预选，否则清空旧预选防止误归类
  useEffect(() => {
    if (!open || userPickedManuallyRef.current) {
      return;
    }
    const top = candidates[0];
    if (top && top.confidenceLevel === 'high') {
      setSelectedTemplateId(top.template.id);
      setSelectedCandidate(top);
      setMatchMethod(suggestedMethod);
    } else {
      setSelectedTemplateId('');
      setSelectedCandidate(null);
      setMatchMethod('manual');
    }
  }, [open, candidates, suggestedMethod]);

  const manualCatalog = useMemo(() => {
    const q = manualQuery.trim().toLowerCase();
    return bank.filter((item) => {
      if (moduleFilter !== 'all' && item.module !== moduleFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      const meta = getTemplateMatchMeta(item.id);
      const haystack = [
        item.id,
        item.title,
        item.module,
        item.knowledgePoint,
        meta?.featureSummary ?? '',
        ...(meta?.coreKeywords ?? []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [bank, moduleFilter, manualQuery]);

  const selectedTemplate = useMemo(
    () => bank.find((item) => item.id === selectedTemplateId),
    [bank, selectedTemplateId],
  );
  const existingForTemplate = useMemo(
    () =>
      selectedTemplateId
        ? records.find(
            (record) => record.templateId === selectedTemplateId && record.id !== editingRecord?.id,
          )
        : undefined,
    [records, selectedTemplateId, editingRecord?.id],
  );
  const isTemplateChanged = Boolean(
    isEditing && editingRecord && selectedTemplateId && selectedTemplateId !== editingRecord.templateId,
  );
  const willResetProgress = Boolean(
    isTemplateChanged &&
      editingRecord &&
      (editingRecord.status !== 'needs_diagnosis' || editingRecord.attempts.length > 0),
  );

  async function processImageFile(file: File) {
    const seq = ++uploadSeqRef.current;
    setError(null);
    setImageProcessing(true);
    try {
      const compressed = await compressQuestionImage(file);
      if (!openRef.current || seq !== uploadSeqRef.current) {
        return;
      }
      const previewUrl = safeCreateObjectUrl(compressed.blob);
      setPendingImage({
        blob: compressed.blob,
        previewUrl,
        fileName: file.name || '错题截图',
        sizeKb: formatKb(compressed.blob.size),
      });
    } catch (err) {
      if (!openRef.current || seq !== uploadSeqRef.current) {
        return;
      }
      setError(err instanceof Error ? err.message : '图片处理失败，请重试。');
    } finally {
      if (seq === uploadSeqRef.current) {
        setImageProcessing(false);
      }
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      void processImageFile(file);
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLDivElement>) {
    const items = event.clipboardData?.items;
    if (!items) {
      return;
    }
    for (const item of items) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          void processImageFile(file);
          return;
        }
      }
    }
  }

  function handleDragOver(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    if (!isDragActive) {
      setIsDragActive(true);
    }
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragActive(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setIsDragActive(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      void processImageFile(file);
    }
  }

  function removeImage() {
    uploadSeqRef.current += 1;
    setImageProcessing(false);
    setPendingImage(null);
    setRetainedImageId(null);
  }

  function pickCandidate(candidate: ModelMatchCandidate) {
    setSelectedTemplateId(candidate.template.id);
    setSelectedCandidate(candidate);
    setPreservedMatchMeta(null);
    setMatchMethod(suggestedMethod);
    userPickedManuallyRef.current = true;
    setError(null);
  }

  function pickManualTemplate(templateId: string) {
    setSelectedTemplateId(templateId);
    const matchingCandidate = candidates.find((item) => item.template.id === templateId) ?? null;
    setSelectedCandidate(matchingCandidate);
    setPreservedMatchMeta(null);
    setMatchMethod('manual');
    userPickedManuallyRef.current = true;
    setError(null);
  }

  async function handleSave() {
    if (saving || imageProcessing) {
      return;
    }
    const hasAnyImage = Boolean(pendingImage || retainedImageId);
    if (!stemText.trim() && !hasAnyImage) {
      setError('请至少填写原题题干/关键词，或上传一张错题图片。');
      return;
    }
    if (!selectedTemplate) {
      setError('请选择一个归类题模型，系统将按该模型生成同型变式复训。');
      return;
    }

    const matchConfidence = selectedCandidate
      ? selectedCandidate.confidence
      : preservedMatchMeta?.confidence;
    const matchedTerms = selectedCandidate
      ? selectedCandidate.matchedTerms
      : preservedMatchMeta?.terms;

    const previewCustom = {
      sourceLabel: sourceLabel.trim(),
      stemText: stemText.trim(),
      ...(pendingImage
        ? { imageId: 'img-pending-check' }
        : retainedImageId
          ? { imageId: retainedImageId }
          : {}),
      ...(myWrongAnswer.trim() ? { myWrongAnswer: myWrongAnswer.trim() } : {}),
      matchMethod,
      ...(matchConfidence !== undefined ? { matchConfidence } : {}),
      ...(matchedTerms && matchedTerms.length > 0 ? { matchedTerms } : {}),
    };

    const problems = validateNewWrongQuestion(
      {
        templateId: selectedTemplate.id,
        originalWrongOptionId: null,
        note,
        customQuestion: previewCustom,
      },
      selectedTemplate,
    );
    if (problems.length > 0) {
      setError(problems[0]);
      return;
    }

    setSaving(true);
    setError(null);
    let savedImageId: string | undefined;
    try {
      if (pendingImage) {
        savedImageId = await saveCustomImage(pendingImage.blob);
      }
      const finalImageId = savedImageId ?? retainedImageId ?? undefined;
      const customPayload = {
        sourceLabel: sourceLabel.trim(),
        stemText: stemText.trim(),
        ...(finalImageId ? { imageId: finalImageId } : {}),
        ...(myWrongAnswer.trim() ? { myWrongAnswer: myWrongAnswer.trim() } : {}),
        matchMethod,
        ...(matchConfidence !== undefined ? { matchConfidence } : {}),
        ...(matchedTerms && matchedTerms.length > 0 ? { matchedTerms } : {}),
      };

      if (isEditing && editingRecord) {
        const oldImageId = editingRecord.customQuestion?.imageId;
        const templateChanged = selectedTemplate.id !== editingRecord.templateId;
        const result = wrongQuestionStore.updateCustomRecord(editingRecord.id, {
          templateId: selectedTemplate.id,
          note,
          customQuestion: customPayload,
        });
        if (!result.ok) {
          if (savedImageId) {
            await deleteCustomImage(savedImageId);
          }
          setError(result.message ?? '保存修改失败，请重试。');
          return;
        }
        if (templateChanged) {
          screeningStore.unmarkPassed(selectedTemplate.id);
        }
        if (oldImageId && oldImageId !== finalImageId) {
          const stillReferenced = collectReferencedImageIds(
            wrongQuestionStore.getSnapshot().records,
          );
          if (!stillReferenced.has(oldImageId)) {
            void deleteCustomImage(oldImageId);
          }
        }
        onSaved?.(editingRecord.id, selectedTemplate.id, { edited: true, templateChanged });
        onClose();
        return;
      }

      const result = wrongQuestionStore.addRecord({
        templateId: selectedTemplate.id,
        originalWrongOptionId: null,
        note,
        customQuestion: customPayload,
      });
      if (!result.ok || !result.record) {
        if (savedImageId) {
          await deleteCustomImage(savedImageId);
        }
        setError(result.message ?? '保存失败，请重试。');
        return;
      }
      screeningStore.unmarkPassed(selectedTemplate.id);
      setSavedRecord({
        id: result.record.id,
        templateId: selectedTemplate.id,
        title: selectedTemplate.title,
      });
      onSaved?.(result.record.id, selectedTemplate.id, { edited: false, templateChanged: false });
    } catch (err) {
      if (savedImageId) {
        await deleteCustomImage(savedImageId);
      }
      setError(err instanceof Error ? err.message : '保存错题失败，请重试。');
    } finally {
      setSaving(false);
    }
  }

  function goToDiagnosis(recordId: string) {
    onClose();
    navigate(`/wrong?focus=${encodeURIComponent(recordId)}`);
  }

  return (
    <>
      <Modal
        open={open && savedRecord === null}
        wide
        title={isEditing ? '编辑自有错题 / 改挂题模型' : '录入我的错题'}
        subtitle={
          isEditing
            ? '修改原题文字、原图或备注会保留当前复习进度；改挂到其他题模型将按新模型重新开始定位与复训'
            : '记录试卷或练习册上的真实错题，挂靠同型题模型后自动开展变式复训与长周期回测'
        }
        onClose={onClose}
        initialFocusRef={sourceInputRef}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>
              取消
            </Button>
            <Button variant="primary" onClick={() => void handleSave()} disabled={saving || imageProcessing}>
              {saving ? '保存中…' : isEditing ? '保存修改' : '存入错题本'}
            </Button>
          </>
        }
      >
        <div className="space-y-5" onPaste={handlePaste}>
          {/* 第一步：原题信息 */}
          <section className="space-y-3" aria-labelledby="custom-wrong-step1">
            <h3 id="custom-wrong-step1" className="font-kai text-[15px] text-ink/75">
              1. 记录你的原题（文字与图片至少填一项）
            </h3>

            <div>
              <label htmlFor="custom-wrong-source" className="block text-[14px] font-medium text-ink">
                题目来源（可选）
              </label>
              <input
                ref={sourceInputRef}
                id="custom-wrong-source"
                type="text"
                value={sourceLabel}
                maxLength={MAX_CUSTOM_SOURCE_LENGTH}
                onChange={(event) => setSourceLabel(event.target.value)}
                placeholder="例如：海淀一模 T7、期中卷第 5 题、五三 P42"
                className="mt-1 w-full border border-ink/25 bg-paper px-3 py-2 text-[15px] text-ink placeholder:text-ink/35"
              />
            </div>

            <div>
              <label htmlFor="custom-wrong-stem" className="block text-[14px] font-medium text-ink">
                原题题干或物理关键词
              </label>
              <textarea
                id="custom-wrong-stem"
                value={stemText}
                maxLength={MAX_CUSTOM_STEM_LENGTH}
                rows={3}
                onChange={(event) => {
                  setStemText(event.target.value);
                  setError(null);
                }}
                placeholder="粘贴原题题干，或输入 2—3 个关键特征词（如「汽车刹车 匀减速」「碰撞 粘在一起」「有界磁场 偏转角」），系统会实时推荐对应题型"
                className="mt-1 w-full border border-ink/25 bg-paper px-3 py-2 text-[15px] leading-6 text-ink placeholder:text-ink/35"
              />
              <p className="mt-1 text-[12px] text-ink/45">
                {`${stemText.length}/${MAX_CUSTOM_STEM_LENGTH} 字 · 输入后自动匹配题型`}
              </p>
            </div>

            <ImageUploadField
              pendingImage={pendingImage}
              retainedImageId={retainedImageId}
              isDragActive={isDragActive}
              imageProcessing={imageProcessing}
              fileInputRef={fileInputRef}
              handleFileChange={handleFileChange}
              handleDragOver={handleDragOver}
              handleDragLeave={handleDragLeave}
              handleDrop={handleDrop}
              removeImage={removeImage}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="custom-wrong-answer" className="block text-[14px] font-medium text-ink">
                  当时错解（可选）
                </label>
                <input
                  id="custom-wrong-answer"
                  type="text"
                  value={myWrongAnswer}
                  maxLength={MAX_CUSTOM_WRONG_ANSWER_LENGTH}
                  onChange={(event) => setMyWrongAnswer(event.target.value)}
                  placeholder="例如：误选 B / 漏了负号"
                  className="mt-1 w-full border border-ink/25 bg-paper px-3 py-2 text-[14px] text-ink placeholder:text-ink/35"
                />
              </div>
              <div>
                <label htmlFor="custom-wrong-note" className="block text-[14px] font-medium text-ink">
                  防坑备注（可选）
                </label>
                <input
                  id="custom-wrong-note"
                  type="text"
                  value={note}
                  maxLength={MAX_NOTE_LENGTH}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="例如：先算停车时间再代位移"
                  className="mt-1 w-full border border-ink/25 bg-paper px-3 py-2 text-[14px] text-ink placeholder:text-ink/35"
                />
              </div>
            </div>
          </section>

          {/* 第二步：自动推荐与题模型归类 */}
          <section
            className="space-y-3 border-t border-ink/15 pt-4"
            aria-labelledby="custom-wrong-step2"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 id="custom-wrong-step2" className="font-kai text-[15px] text-ink/75">
                2. 归类到同型题模型（解锁参数化变式复训）
              </h3>
              {selectedTemplate ? (
                <span className="bg-mark px-2 py-0.5 text-[12px] font-semibold text-ink">
                  已选：{selectedTemplate.id} · {selectedTemplate.module}
                </span>
              ) : (
                <span className="text-[12px] text-ink/45">尚未选择</span>
              )}
            </div>

            {recognizerNotice ? (
              <p className="border-l-2 border-ink/40 bg-mist/50 py-2 pl-3 pr-3 text-[13px] leading-5 text-ink/75">
                {recognizerNotice}
              </p>
            ) : null}

            <TemplatePicker
              bank={bank}
              candidates={candidates}
              manualCatalog={manualCatalog}
              selectedTemplateId={selectedTemplateId}
              moduleFilter={moduleFilter}
              manualQuery={manualQuery}
              setModuleFilter={setModuleFilter}
              setManualQuery={setManualQuery}
              pickCandidate={pickCandidate}
              pickManualTemplate={pickManualTemplate}
            />

            {isTemplateChanged && editingRecord ? (
              <p
                role="note"
                className={`border-l-2 py-2 pl-3 pr-3 text-[13px] leading-6 text-ink ${
                  willResetProgress ? 'border-signal bg-mist/60' : 'border-ink/40 bg-mist/40'
                }`}
              >
                {willResetProgress
                  ? `注意：将题模型从 ${editingRecord.templateId} 改挂为 ${selectedTemplateId} 会重置原模型的错因定位、复训/回测进度与历史作答记录，改挂后将从「待定位」重新开始。`
                  : `将把这道自有错题从 ${editingRecord.templateId} 改挂为 ${selectedTemplateId}，保存后按新模型开展错因自评与变式复训。`}
              </p>
            ) : null}

            {existingForTemplate ? (
              <p className="text-[12px] leading-5 text-ink/55">
                提示：题模型 {selectedTemplateId} 在错题本中已有其他记录，本次保存将保持独立案例。
              </p>
            ) : null}
          </section>

          {error ? (
            <p role="alert" className="border-l-2 border-signal py-2 pl-3 text-[14px] leading-6 text-ink">
              {error}
            </p>
          ) : null}
        </div>
      </Modal>

      <Modal
        open={open && savedRecord !== null}
        title="自有错题已加入错题本"
        subtitle={
          savedRecord ? `归类模型 ${savedRecord.templateId}｜${savedRecord.title}` : undefined
        }
        onClose={onClose}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>
              稍后处理
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (savedRecord) {
                  goToDiagnosis(savedRecord.id);
                }
              }}
            >
              开始错因自评
            </Button>
          </>
        }
      >
        <p className="text-[15px] leading-7 text-ink/75">
          原题已保存至当前浏览器。下一步完成错因自评后，即可直接按该模型开展参数化变式复训与
          1·3·7·14·30 天长周期回测。
        </p>
      </Modal>
    </>
  );
}
