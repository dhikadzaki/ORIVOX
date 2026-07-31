import type {
  DomainTerm, UbiquitousLanguageEntry, BoundedContextCandidate, ContextRelationship, ContextMap,
  DomainClassification, Ambiguity,
} from './types.js';

import {
  deterministicDomainTermId,
  deterministicBoundedContextId,
  deterministicAmbiguityId,
} from './types.js';

export interface DomainDiscoveryRepository {
  saveTerm(term: DomainTerm): Promise<void>;
  loadTerm(termId: string): Promise<DomainTerm | null>;
  listTerms(projectId: string): Promise<readonly DomainTerm[]>;
  saveUbiquitousLanguageEntry(entry: UbiquitousLanguageEntry): Promise<void>;
  loadUbiquitousLanguageEntry(entryId: string): Promise<UbiquitousLanguageEntry | null>;
  listUbiquitousLanguageEntries(projectId: string): Promise<readonly UbiquitousLanguageEntry[]>;
  saveContext(context: BoundedContextCandidate): Promise<void>;
  loadContext(contextId: string): Promise<BoundedContextCandidate | null>;
  listContexts(projectId: string): Promise<readonly BoundedContextCandidate[]>;
  saveRelationship(relationship: ContextRelationship): Promise<void>;
  loadRelationship(relationshipId: string): Promise<ContextRelationship | null>;
  listRelationships(projectId: string): Promise<readonly ContextRelationship[]>;
  saveContextMap(map: ContextMap): Promise<void>;
  loadContextMap(mapId: string): Promise<ContextMap | null>;
}

export type CreateTermInput = Readonly<{
  projectId: string;
  term: string;
  definition: string;
  synonyms?: readonly string[];
  antonyms?: readonly string[];
  contextIds?: readonly string[];
  tags?: readonly string[];
  timestamp?: string;
}>;

export type CreateContextInput = Readonly<{
  projectId: string;
  name: string;
  description: string;
  classification?: DomainClassification;
  tags?: readonly string[];
  timestamp?: string;
}>;

export interface DomainDiscoveryService {
  createTerm(input: CreateTermInput): Promise<DomainTerm>;
  createContext(input: CreateContextInput): Promise<BoundedContextCandidate>;
  detectAmbiguities(projectId: string): Promise<readonly Ambiguity[]>;
  listByProject(projectId: string): Promise<{
    terms: readonly DomainTerm[];
    contexts: readonly BoundedContextCandidate[];
    relationships: readonly ContextRelationship[];
  }>;
}

export const createDomainDiscoveryService = (
  repo: DomainDiscoveryRepository,
): DomainDiscoveryService => {
  const createTerm = async (input: CreateTermInput): Promise<DomainTerm> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const termId = deterministicDomainTermId(input.projectId, input.term);
    const term: DomainTerm = Object.freeze({
      termId,
      projectId: input.projectId,
      term: input.term.trim(),
      definition: input.definition.trim(),
      synonyms: input.synonyms ? Object.freeze([...input.synonyms]) : Object.freeze([]),
      antonyms: input.antonyms ? Object.freeze([...input.antonyms]) : Object.freeze([]),
      contextIds: input.contextIds ? Object.freeze([...input.contextIds]) : Object.freeze([]),
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveTerm(term);
    return term;
  };

  const createContext = async (input: CreateContextInput): Promise<BoundedContextCandidate> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const contextId = deterministicBoundedContextId(input.projectId, input.name);
    const context: BoundedContextCandidate = Object.freeze({
      contextId,
      projectId: input.projectId,
      name: input.name.trim(),
      description: input.description.trim(),
      classification: input.classification ?? 'supporting',
      entities: Object.freeze([]),
      valueObjects: Object.freeze([]),
      aggregates: Object.freeze([]),
      domainEvents: Object.freeze([]),
      commands: Object.freeze([]),
      policies: Object.freeze([]),
      processes: Object.freeze([]),
      capabilities: Object.freeze([]),
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveContext(context);
    return context;
  };

  const detectAmbiguities = async (projectId: string): Promise<readonly Ambiguity[]> => {
    const terms = await repo.listTerms(projectId);
    const ambiguities: Ambiguity[] = [];
    const seen = new Set<string>();

    for (let i = 0; i < terms.length; i++) {
      for (let j = i + 1; j < terms.length; j++) {
        const a = terms[i];
        const b = terms[j];
        if (a.term.toLowerCase() === b.term.toLowerCase()) {
          const key = a.termId < b.termId ? `${a.termId}:${b.termId}` : `${b.termId}:${a.termId}`;
          if (!seen.has(key)) {
            seen.add(key);
            ambiguities.push(Object.freeze({
              ambiguityId: deterministicAmbiguityId(projectId, ambiguities.length + 1),
              sourceTermId: a.termId,
              targetTermId: b.termId,
              description: `Term "${a.term}" defined multiple times`,
              severity: 'medium',
            }));
          }
        }
      }
    }

    return Object.freeze(ambiguities);
  };

  const listByProject = async (projectId: string): Promise<{
    terms: readonly DomainTerm[];
    contexts: readonly BoundedContextCandidate[];
    relationships: readonly ContextRelationship[];
  }> => {
    const [terms, contexts, relationships] = await Promise.all([
      repo.listTerms(projectId),
      repo.listContexts(projectId),
      repo.listRelationships(projectId),
    ]);
    return { terms, contexts, relationships };
  };

  return Object.freeze({
    createTerm,
    createContext,
    detectAmbiguities,
    listByProject,
  }) satisfies DomainDiscoveryService;
};
