from sources_uses_api.contracts import ConfigurationContent, SolveRequest, configuration_hash


def source(id="S1", **extra):
    base = dict(
        id=id,
        label=id,
        category="Funding",
        amount=100.0,
        cost_bps=100.0,
        currency="USD",
        legal_entity="A",
        asset_class="Cash",
        tenor_days=1.0,
        priority_tier=1,
        minimum=None,
        maximum=None,
        lot_size=None,
        tags=[],
        provenance="user_input",
        haircut_pct=0.0,
        internality="internal",
    )
    return {**base, **extra}


def use(id="U1", **extra):
    base = dict(
        id=id,
        label=id,
        category="Obligation",
        amount=90.0,
        bid_bps=0.0,
        currency="USD",
        legal_entity="A",
        asset_class="Cash",
        tenor_days=1.0,
        priority_tier=1,
        minimum=None,
        maximum=None,
        lot_size=None,
        tags=[],
        provenance="user_input",
        policy="hard",
        shortfall_penalty_bps=1000.0,
    )
    return {**base, **extra}


def make_request(sources=None, uses=None, rules=None):
    sources = sources if sources is not None else [source()]
    uses = uses if uses is not None else [use()]
    rules = (
        rules
        if rules is not None
        else [
            dict(
                source_id=s["id"],
                use_id=u["id"],
                status="allowed",
                note="",
                provenance="user_input",
            )
            for s in sources
            for u in uses
        ]
    )
    config = ConfigurationContent.model_validate(
        dict(schema_version="1.0.0", sources=sources, uses=uses, compatibility=rules)
    )
    return SolveRequest(
        api_schema_version="1.0.0",
        currency="USD",
        configuration=config,
        configuration_hash=configuration_hash(config),
    )
