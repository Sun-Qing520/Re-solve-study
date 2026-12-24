import type { ModelMatchCandidate } from '../../lib/modelMatcher';
import type { RecognitionResult } from '../../lib/questionRecognizer';
import type { PhysicsModule } from '../../types/question';
import type { ModelMatchMethod, WrongQuestion } from '../../types/wrongQuestion';
import type { PendingImage } from './ImageUploadField';

export interface PreservedMatchMeta {
  readonly confidence?: number;
  readonly terms?: readonly string[];
}

export interface SavedCustomRecordSummary {
  readonly id: string;
  readonly templateId: string;
  readonly title: string;
}

export interface CustomWrongFormState {
  readonly sourceLabel: string;
  readonly stemText: string;
  readonly myWrongAnswer: string;
  readonly note: string;
  readonly pendingImage: PendingImage | null;
  readonly retainedImageId: string | null;
  readonly imageProcessing: boolean;
  readonly isDragActive: boolean;
  readonly imageRecognition: RecognitionResult | null;
  readonly selectedTemplateId: string;
  readonly matchMethod: ModelMatchMethod;
  readonly selectedCandidate: ModelMatchCandidate | null;
  readonly preservedMatchMeta: PreservedMatchMeta | null;
  readonly moduleFilter: PhysicsModule | 'all';
  readonly manualQuery: string;
  readonly saving: boolean;
  readonly error: string | null;
  readonly savedRecord: SavedCustomRecordSummary | null;
}

export type CustomWrongFormAction =
  | { readonly type: 'reset'; readonly editingRecord: WrongQuestion | null }
  | { readonly type: 'patch'; readonly patch: Partial<CustomWrongFormState> }
  | {
      readonly type: 'select_template';
      readonly templateId: string;
      readonly matchMethod: ModelMatchMethod;
      readonly candidate: ModelMatchCandidate | null;
      readonly clearPreserved?: boolean;
      readonly clearError?: boolean;
    }
  | { readonly type: 'remove_image' };

/**
 * 统一构建弹窗的初始状态（新建清空 / 编辑回填）：
 * 所有表单与交互字段集中在同一结构中，由类型系统保证不会漏清任何状态。
 */
export function createCustomWrongFormState(
  editingRecord: WrongQuestion | null = null,
): CustomWrongFormState {
  const existing = editingRecord?.customQuestion;
  const isEditing = Boolean(editingRecord && existing);

  return {
    sourceLabel: isEditing && existing ? existing.sourceLabel : '',
    stemText: isEditing && existing ? existing.stemText : '',
    myWrongAnswer: isEditing && existing ? (existing.myWrongAnswer ?? '') : '',
    note: isEditing && editingRecord ? editingRecord.note : '',
    pendingImage: null,
    retainedImageId: isEditing && existing ? (existing.imageId ?? null) : null,
    imageProcessing: false,
    isDragActive: false,
    imageRecognition: null,
    selectedTemplateId: isEditing && editingRecord ? editingRecord.templateId : '',
    matchMethod: isEditing && existing ? existing.matchMethod : 'manual',
    selectedCandidate: null,
    preservedMatchMeta:
      isEditing && existing
        ? {
            confidence: existing.matchConfidence,
            terms: existing.matchedTerms,
          }
        : null,
    moduleFilter: 'all',
    manualQuery: '',
    saving: false,
    error: null,
    savedRecord: null,
  };
}

export function customWrongFormReducer(
  state: CustomWrongFormState,
  action: CustomWrongFormAction,
): CustomWrongFormState {
  switch (action.type) {
    case 'reset':
      return createCustomWrongFormState(action.editingRecord);
    case 'patch':
      return { ...state, ...action.patch };
    case 'select_template':
      return {
        ...state,
        selectedTemplateId: action.templateId,
        matchMethod: action.matchMethod,
        selectedCandidate: action.candidate,
        ...(action.clearPreserved ? { preservedMatchMeta: null } : {}),
        ...(action.clearError ? { error: null } : {}),
      };
    case 'remove_image':
      return {
        ...state,
        imageProcessing: false,
        pendingImage: null,
        retainedImageId: null,
      };
  }
}
