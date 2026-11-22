"""Effective pair authority, independent of cost and inferred asset classifications."""

from sources_uses_api.contracts import ConfigurationContent


def compatibility_decision(source_currency, use_currency, source_entity, use_entity, status):
    if source_currency != use_currency:
        reason = "CURRENCY_MISMATCH"
    elif status == "denied":
        reason = "EXPLICIT_DENY"
    elif status != "allowed":
        reason = "UNSPECIFIED"
    elif source_entity != use_entity:
        reason = "EXPLICIT_ALLOW_CROSS_ENTITY"
    else:
        reason = "EXPLICIT_ALLOW"
    return {
        "allowed": reason in ("EXPLICIT_ALLOW", "EXPLICIT_ALLOW_CROSS_ENTITY"),
        "reason": reason,
    }


def effective_matrix(configuration: ConfigurationContent):
    rules = {(r.source_id, r.use_id): r for r in configuration.compatibility}
    return [
        {
            "source_id": s.id,
            "use_id": u.id,
            **compatibility_decision(
                s.currency,
                u.currency,
                s.legal_entity,
                u.legal_entity,
                rules[(s.id, u.id)].status if (s.id, u.id) in rules else None,
            ),
        }
        for s in sorted(configuration.sources, key=lambda r: r.id)
        for u in sorted(configuration.uses, key=lambda r: r.id)
    ]
