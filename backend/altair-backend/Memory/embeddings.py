"""
A.L.T.A.I.R — Embeddings placeholder.

Provides a stub interface for semantic similarity search.
Swap out the backend when you integrate a local embedding model
(e.g. nomic-embed-text via Ollama, sentence-transformers, etc.).
"""

from typing import List, Tuple

from core.logger import get_logger

logger = get_logger(__name__)


class EmbeddingEngine:
    """
    Placeholder embedding engine.

    Replace `embed()` with a real embedding call when a local model is available.
    The cosine_similarity() and search() methods are ready to use once real
    embeddings are wired in.
    """

    def embed(self, text: str) -> List[float]:
        """
        Return a vector embedding for the given text.

        Stub: returns an empty list. Replace with:
            import ollama
            resp = ollama.embeddings(model="nomic-embed-text", prompt=text)
            return resp["embedding"]
        """
        logger.debug("embed() stub called — returning empty vector")
        return []

    def cosine_similarity(self, a: List[float], b: List[float]) -> float:
        """Cosine similarity between two vectors."""
        if not a or not b or len(a) != len(b):
            return 0.0
        dot = sum(x * y for x, y in zip(a, b))
        mag_a = sum(x ** 2 for x in a) ** 0.5
        mag_b = sum(x ** 2 for x in b) ** 0.5
        if mag_a == 0 or mag_b == 0:
            return 0.0
        return dot / (mag_a * mag_b)

    def rank(
        self,
        query: str,
        candidates: List[str],
        top_k: int = 5,
    ) -> List[Tuple[str, float]]:
        """
        Rank candidate strings by semantic similarity to the query.

        Returns a list of (text, score) tuples sorted by descending score.
        """
        q_vec = self.embed(query)
        scored = []
        for text in candidates:
            vec = self.embed(text)
            score = self.cosine_similarity(q_vec, vec)
            scored.append((text, score))
        return sorted(scored, key=lambda x: x[1], reverse=True)[:top_k]


embedding_engine = EmbeddingEngine()
