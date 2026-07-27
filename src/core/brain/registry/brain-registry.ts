import {
  Knowledge,
  KnowledgePackageSource,
  KnowledgeRecord,
  KnowledgeRelationship,
  KnowledgeSource,
  createBundledKnowledgePackageSource,
  createCoverageTracker,
  createKnowledge,
  createKnowledgeIndex,
  createKnowledgeLoader,
  createKnowledgePackageInstaller,
  createKnowledgePackageValidator,
  createPermanentKnowledgeRegistry,
  createRelationshipIndex,
  validateKnowledgeManifestCatalog,
  validateKnowledgeTaxonomy,
  validateKnowledgeWorkQueue,
} from '../knowledge/index.js';
import { Memory, createMemory } from '../memory/index.js';
import { Retrieval, createRetrieval } from '../retrieval/index.js';
import { Context, createContext } from '../context/index.js';
import { Attention, createAttention } from '../attention/index.js';
import { Reasoning, createReasoning } from '../reasoning/index.js';
import { Validation, createValidation } from '../validation/index.js';
import { Decision, createDecision } from '../decision/index.js';
import { Planner, createPlanner } from '../planner/index.js';
import { State, createState } from '../state/index.js';
import { Learning, createLearning } from '../learning/index.js';

export interface BrainRegistry {
  knowledge: Knowledge;
  memory: Memory;
  retrieval: Retrieval;
  context: Context;
  attention: Attention;
  reasoning: Reasoning;
  validation: Validation;
  decision: Decision;
  planner: Planner;
  state: State;
  learning: Learning;
  diagnostics: BrainDiagnostics;
}

export interface BrainDiagnostics {
  getKnowledgeIntegrity(): {
    records: KnowledgeRecord[];
    relationships: KnowledgeRelationship[];
    sources: KnowledgeSource[];
    indexedRecordIds: string[];
    indexedRelationshipIds: string[];
  };
  rebuildKnowledgeIndexes(): void;
}

export interface BrainRegistryOptions {
  packageSource?: KnowledgePackageSource;
}

export const createBrainRegistry = (
  options: BrainRegistryOptions = {}
): BrainRegistry => {
  const packageSource =
    options.packageSource ?? createBundledKnowledgePackageSource();
  const loader = createKnowledgeLoader(packageSource);
  const taxonomy = loader.getTaxonomy();
  const taxonomyValidation = validateKnowledgeTaxonomy(taxonomy);
  const manifestCatalogValidation = validateKnowledgeManifestCatalog(
    loader.discover(),
    taxonomy
  );
  const workQueueValidation = validateKnowledgeWorkQueue(
    loader.getWorkQueue(),
    taxonomy
  );
  const catalogIssues = [
    ...taxonomyValidation.issues,
    ...manifestCatalogValidation.issues,
    ...workQueueValidation.issues,
  ];
  if (catalogIssues.length > 0) {
    throw new Error(
      `Unable to initialize knowledge catalog: ${catalogIssues
        .map((issue) => `${issue.code}: ${issue.message}`)
        .join('; ')}`
    );
  }
  const permanentKnowledge = createPermanentKnowledgeRegistry();
  const knowledgeIndex = createKnowledgeIndex();
  const relationshipIndex = createRelationshipIndex();
  const coverageTracker = createCoverageTracker(
    taxonomy,
    permanentKnowledge
  );
  const packageInstaller = createKnowledgePackageInstaller({
    loader,
    validator: createKnowledgePackageValidator(taxonomy),
    repository: permanentKnowledge,
    index: knowledgeIndex,
    relationshipIndex,
  });
  const knowledge = createKnowledge({
    repository: permanentKnowledge,
    index: knowledgeIndex,
    relationshipIndex,
    taxonomy,
    coverageTracker,
  });
  const memory = createMemory();
  const learning = createLearning(knowledge, memory, packageInstaller);
  const foundation = learning.installPackage('architecture-foundations');
  if (!foundation.installed) {
    throw new Error(
      `Unable to initialize architecture knowledge: ${foundation.errors.join('; ')}`
    );
  }
  const retrieval = createRetrieval(knowledge, memory);
  const context = createContext();
  const attention = createAttention();
  const reasoning = createReasoning();
  const validation = createValidation();
  const decision = createDecision();
  const planner = createPlanner();
  const state = createState();
  const diagnostics: BrainDiagnostics = {
    getKnowledgeIntegrity: () => ({
      records: permanentKnowledge.getAllRecords(),
      relationships: permanentKnowledge.getAllRelationships(),
      sources: permanentKnowledge.getAllSources(),
      indexedRecordIds: knowledgeIndex.getRecordIds(),
      indexedRelationshipIds: relationshipIndex.getRelationshipIds(),
    }),
    rebuildKnowledgeIndexes: () => {
      const records = permanentKnowledge.getAllRecords();
      knowledgeIndex.rebuild(records);
      relationshipIndex.rebuild(
        records,
        permanentKnowledge.getAllRelationships()
      );
    },
  };

  return {
    knowledge,
    memory,
    retrieval,
    context,
    attention,
    reasoning,
    validation,
    decision,
    planner,
    state,
    learning,
    diagnostics,
  };
};
