# Scénario de référence exécutable.
#   python3 gen_golden.py : lit scenario_reference.json (SOURCE) et génère scenario_reference_test.sql
# Le SQL généré crée le grand livre (modèle unique : la plateforme émet les UV et tient la banque
# et les PSP, ADR-313), mène l'événement dans l'ordre de clôture d'ADR-309, rejoue chaque
# transaction avec post_transaction, obtient les versements par les fonctions de la base (versement
# unique préparé par le système, redevance demandée à deux, résultat saisi puis validé, ADR-413,
# ADR-418), puis compare les soldes et les lignes de la base à ceux du scénario.
import json

ref = json.load(open("scenario_reference.json"))
accounts, transactions, expected = ref["accounts"], ref["transactions"], ref["expected"]
PARTIES = ref["parties"]
LIVE_END = expected["after_festival"]["after_tx"]
CLOSING_END = expected["before_payouts"]["after_tx"]

LEDGER = "10000000-0000-0000-0000-00000000a001"
EVENT, JUR = "60000000-0000-0000-0000-00000000a001", "50000000-0000-0000-0000-00000000a001"
USER1, USER2 = "90000000-0000-0000-0000-00000000a001", "90000000-0000-0000-0000-00000000a002"
ADM1, ADM2 = "90000000-0000-0000-0000-00000000a003", "90000000-0000-0000-0000-00000000a004"
REQUEST = "70000000-0000-0000-0000-00000000a001"
IBAN = "enc:v1:k1:AAAAAAAAAAAAAAAA"      # enveloppe factice : la base ne la déchiffre pas
# Étape de clôture enregistrée après la transaction de ce type (ordre : interfaces.md §1.6).
STEPS = {"BREAKAGE": "BREAKAGE", "DEPOSIT_FORFEITED": "DEPOSIT_FORFEIT",
         "PROMO_EXPIRY": "PROMO_EXPIRY", "PITCH_FEE": "PITCH_FEES",
         "OPERATOR_FEE": "OPERATOR_FEE", "PLATFORM_FEE": "PLATFORM_FEE"}

# ---------------------------------------------------------------- pgTAP
def q(x): return "$Q$" + x + "$Q$"
def lit(x): return "'" + x.replace("'", "''") + "'"
out = []; n_tests = 0
def t(sql):
    global n_tests; n_tests += 1; out.append(sql)
def is_(expr, value, label):
    t(f"SELECT is(({expr}), {value}, {q(label)});")

op = PARTIES["OPE"]["id"]
org = PARTIES["ORG"]["id"]
plt = PARTIES["PLT"]["id"]
out.append(f"SET app.operator_id = '{op}';")
for k, p in PARTIES.items():
    opcol = "NULL" if p["kind"] in ("PLATFORM", "OPERATOR") else f"'{op}'"
    # Mission E (0131) : un commerçant a toujours un organisateur parent.
    parent = f"'{org}'" if p["kind"] == "MERCHANT" else "NULL"
    out.append(f"INSERT INTO party (id, kind, operator_id, legal_name, country_code, parent_id) "
               f"VALUES ('{p['id']}','{p['kind']}',{opcol},{q(p['name'])},'SN',{parent});")
out.append(f"INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, "
           f"breakage_destination) VALUES ('{JUR}','SN',901,'2026-01-01','ORGANIZER');")
# Fin passée : le versement unique est dû (date due = fin + délai) dès les six étapes faites.
out.append(f"INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, "
           f"jurisdiction_id, funds_holder, ends_at) VALUES ('{EVENT}','{op}','{org}',"
           f"{q(ref['name'])},'XOF','Africa/Dakar','{JUR}','ORGANIZER', "
           f"clock_timestamp() - interval '30 days');")
out.append(f"INSERT INTO ledger (id, operator_id, scope_type, scope_id, currency, issuer_id, "
           f"funds_holder_id) VALUES ('{LEDGER}','{op}','EVENT','{EVENT}','XOF','{plt}','{plt}');")
for a in accounts:
    owner = f"'{PARTIES[a['owner']]['id']}'" if a["owner"] else "NULL"
    out.append(f"INSERT INTO account (operator_id, ledger_id, code, family, purpose, "
               f"owner_party_id, normal_side, allow_negative) VALUES ('{op}','{LEDGER}',"
               f"'{a['code']}','{a['family']}','{a['purpose']}',{owner},'{a['normal_side']}',"
               f"{str(a['allow_negative']).lower()});")
# comptes « chauds » comme en production : commissions, taxes, créances PSP
out.append("UPDATE account SET hot = true WHERE code IN "
           "('L-ORG-COM','L-ORG-TVA','A-PSP-WAVE','A-PSP-OM','A-PSP-CARTE');")
# Règles de frais des lignes du scénario (0152 : toute ligne de frais garde sa règle). Montage :
# les montants viennent du scénario, les règles ne les calculent pas.
FEE_RULES = {pair: f"7f000000-0000-0000-0000-00000000a{n:03d}" for n, pair in enumerate((
    ("PURCHASE", "ORG_COM"), ("TOPUP", "ORG_FPSP"), ("ACTIVATION_FEE", "ORG_FFEST"),
    ("OPERATOR_FEE", "ORG_FPREST"), ("PLATFORM_FEE", "PLT_REDEV")), start=1)}
for (tx_type, purpose), rule_id in FEE_RULES.items():
    out.append(f"INSERT INTO fee_rule (id, operator_id, scope_type, scope_id, payer_purpose, "
               f"beneficiary_purpose, basis, trigger, valid_from) "
               f"VALUES ('{rule_id}','{op}','EVENT',"
               f"'{EVENT}','{tx_type}','{purpose}','FIXED','CLOSING','2026-01-01');")
PURPOSES = {a["code"]: a["purpose"] for a in accounts}
# Deux personnes du prestataire (écritures BACKOFFICE, lot), deux de la plateforme (versements).
for uid, opcol in ((USER1, f"'{op}'"), (USER2, f"'{op}'"), (ADM1, "NULL"), (ADM2, "NULL")):
    out.append(f"INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name) "
               f"VALUES ('{uid}', {opcol}, 'https://idp.test', 's{uid}', '{uid}@test', 'P');")
for uid in (ADM1, ADM2):
    out.append(f"INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by) "
               f"VALUES ('{uid}', 'PLATFORM_ADMIN', 'PLATFORM', NULL, NULL);")
# Versement initié par la base : clé du scénario -> versement.
out.append("CREATE TEMP TABLE sc_payout (key text PRIMARY KEY, payout_id uuid NOT NULL);")

def post_sql(tx):
    def rule(line):
        rule_id = FEE_RULES.get((tx["type"], PURPOSES[line["account"]]))
        return {"fee_rule_id": rule_id} if rule_id else {}
    lines = json.dumps([{"account_id": "@" + l["account"], "amount": l["amount"],
                         "memo": l["memo"], **rule(l)} for l in tx["lines"]], ensure_ascii=False)
    # les codes sont remplacés par les identifiants au moment de l'appel
    lines_expr = (f"(SELECT jsonb_agg(jsonb_set(e, '{{account_id}}', to_jsonb((SELECT id::text "
                  f"FROM account WHERE ledger_id = '{LEDGER}' AND code = substr(e->>'account_id', "
                  f"2))))) FROM jsonb_array_elements({lit(lines)}::jsonb) e)")
    rev = (f"(SELECT id FROM journal_transaction WHERE ledger_id = '{LEDGER}' AND "
           f"idempotency_key = {lit(tx['reverses_key'])})" if tx.get("reverses_key") else "NULL")
    appr = (f", NULL, {rev}, '{USER1}', '{USER2}'" if tx["source"] == "BACKOFFICE"
            else (f", NULL, {rev}" if tx.get("reverses_key") else ""))
    return (f"SELECT post_transaction('{LEDGER}', '{tx['type']}', {lit(tx['idempotency_key'])}, "
            f"'{tx['occurred_at']}', '{tx['source']}', {lines_expr}{appr})")

def check_balances(label, bal, at=None):
    src = (f"trial_balance_at('{LEDGER}', '{at}')" if at else
           f"(SELECT code, signed_balance FROM trial_balance WHERE ledger_id = '{LEDGER}') tb")
    exp = ", ".join(f"('{c}', {v})" for c, v in bal.items())
    got = f"SELECT code, signed_balance::bigint FROM {src} ORDER BY code"
    want = f"SELECT code, bal::bigint FROM (VALUES {exp}) v(code, bal) ORDER BY code"
    t(f"SELECT results_eq({q(got)}, {q(want)}, {q(label)});")

# Lignes écrites par la base pour un versement, comparées à celles du scénario (compte, montant).
def check_lines(tx, column, key, label):
    got = (f"SELECT a.code, p.amount::bigint, j.type::text FROM sc_payout s JOIN payout po "
           f"ON po.id = s.payout_id JOIN journal_transaction j ON j.id = po.{column} "
           f"JOIN posting p ON p.transaction_id = j.id JOIN account a ON a.id = p.account_id "
           f"WHERE s.key = {lit(key)} ORDER BY a.code")
    exp = ", ".join(f"('{l['account']}', {l['amount']})" for l in tx["lines"])
    want = (f"SELECT code, amount::bigint, '{tx['type']}'::text FROM (VALUES {exp}) "
            f"v(code, amount) ORDER BY code")
    t(f"SELECT results_eq({q(got)}, {q(want)}, {q(label)});")

def pending(tx):
    return abs(next(l["amount"] for l in tx["lines"] if l["account"] == "L-VERS-ENCOURS"))

def payout_tx(tx, label):
    key, via = tx["idempotency_key"], tx["via"]
    if via == "validate_payout":
        out.append("SELECT ops_prepare_due_payouts(NULL);")
        mine = f"FROM payout WHERE ledger_id = '{LEDGER}' AND status = 'PREPARED'"
        is_(f"SELECT amount {mine}", f"{pending(tx)}::bigint",
            label + " : montant préparé par le système")
        out.append(f"INSERT INTO sc_payout SELECT {lit(key)}, id {mine};")
        call = (f"SELECT validate_payout((SELECT payout_id FROM sc_payout WHERE key = "
                f"{lit(key)}), '{ADM1}')")
        t(f"SELECT lives_ok({q(call)}, {q(label + ' : validé par la plateforme')});")
        check_lines(tx, "initiated_tx_id", key, label + " : lignes écrites par la base")
    elif via == "payout_batch":
        line = next(l for l in tx["lines"] if l["account"] == "L-PLT-VERS")
        payload = json.dumps([{"beneficiary": "PLATFORM", "beneficiary_id": plt,
                               "amount": line["amount"], "method": "BANK_TRANSFER",
                               "iban": IBAN}])
        out.append(f"INSERT INTO approval_request (id, operator_id, action, target_id, payload, "
                   f"requested_by) VALUES ('{REQUEST}', '{op}', 'PAYOUT', '{LEDGER}', '{{}}', "
                   f"'{USER1}');")
        out.append(f"UPDATE approval_request SET status = 'APPROVED', decided_by = '{USER2}', "
                   f"decided_at = now() WHERE id = '{REQUEST}';")
        call = (f"SELECT create_payout_batch('{LEDGER}', '{REQUEST}', {lit(payload)}::jsonb, "
                f"'{USER1}', '{USER2}')")
        t(f"SELECT lives_ok({q(call)}, {q(label + ' : redevance demandée à deux')});")
        out.append(f"INSERT INTO sc_payout SELECT {lit(key)}, id FROM payout "
                   f"WHERE approval_request_id = '{REQUEST}';")
        check_lines(tx, "initiated_tx_id", key, label + " : lignes écrites par la base")
    else:
        ok = tx["type"] == "PAYOUT_CONFIRMED"
        pid = f"(SELECT payout_id FROM sc_payout WHERE key = {lit(tx['of'])})"
        outcome = "CONFIRMED" if ok else "FAILED"
        refs = f"{lit(key)}, NULL" if ok else f"NULL, {lit(key)}"
        enter = f"SELECT enter_payout_result({pid}, '{outcome}', {refs}, '{ADM1}')"
        t(f"SELECT lives_ok({q(enter)}, {q(label + ' : résultat saisi')});")
        valid = f"SELECT validate_payout_result({pid}, 1, '{ADM2}')"
        t(f"SELECT lives_ok({q(valid)}, {q(label + ' : validé par une autre personne')});")
        check_lines(tx, "settled_tx_id", tx["of"], label + " : lignes écrites par la base")

def status(st):
    call = f"SELECT set_event_status('{EVENT}', '{st}', '{USER1}')"
    t(f"SELECT lives_ok({q(call)}, {q('statut de l événement : ' + st)});")

PSP_STATEMENTS = (
    f"DO $R$ DECLARE a record; BEGIN FOR a IN SELECT id, code FROM account WHERE ledger_id = "
    f"'{LEDGER}' AND code LIKE 'A-PSP-%' LOOP PERFORM import_statement_lines(jsonb_build_object("
    f"'ledger_id', '{LEDGER}', 'account_id', a.id, 'source', a.code, 'file_sha256', md5(a.code) "
    f"|| md5(a.code || 'x'), 'statement_date', greatest(current_date + 1, (SELECT "
    f"max(t.occurred_at)::date + 1 FROM journal_transaction t WHERE t.ledger_id = '{LEDGER}'))"
    f"::text, 'closing_balance', (SELECT coalesce(sum(p.amount), 0) FROM posting p WHERE "
    f"p.account_id = a.id), 'currency', 'XOF', 'imported_by', '{USER1}'), '[]'::jsonb); "
    f"END LOOP; END $R$;")

def record_step(step, tx):
    return (f"SELECT record_closing_step('{EVENT}', '{step}', 'DONE', ARRAY(SELECT id FROM "
            f"journal_transaction WHERE ledger_id = '{LEDGER}' AND idempotency_key = "
            f"{lit(tx['idempotency_key'])}), '{{}}'::jsonb, '{USER1}')")

coverage = expected["coverage"]
status("LIVE")
for tx in transactions:
    no = tx["no"]
    label = "T%02d %s (%s)" % (no, tx["label"], tx["type"])
    if tx["type"] == "CASH_CLOSE":
        status("CLOSING")
    if tx["type"] == "ANOMALY_RESOLUTION":
        status("RECONCILING")
    if tx["type"] == "BREAKAGE":
        # Dépôt fait et PSP virés : la dette du guichet est nulle, les PSP sont rapprochés.
        is_(f"SELECT outstanding FROM desk_debt WHERE ledger_id = '{LEDGER}'", "0::bigint",
            "avant SETTLING : dette du guichet soldée")
        out.append(PSP_STATEMENTS)
        status("SETTLING")
        early = record_step("DEPOSIT_FORFEIT", tx)
        t(f"SELECT throws_ok({q(early)}, 'CL019', NULL, 'étape hors ordre refusée (casse d''abord)');")
    if "via" in tx:
        payout_tx(tx, label)
    else:
        t(f"SELECT lives_ok({q(post_sql(tx))}, {q(label)});")
    if tx["type"] in STEPS:
        step = STEPS[tx["type"]]
        if step == "PLATFORM_FEE":
            out.append("SELECT ops_prepare_due_payouts(NULL);")
            is_(f"SELECT count(*)::int FROM payout WHERE ledger_id = '{LEDGER}'", "0",
                "aucun versement préparé avant la sixième étape")
        t(f"SELECT lives_ok({q(record_step(step, tx))}, {q('étape de clôture : ' + step)});")
    if no == LIVE_END:
        check_balances(f"fin du festival (après T{LIVE_END}) : soldes = scénario",
                       expected["after_festival"]["balances"], at=tx["occurred_at"])
    if no == CLOSING_END:
        check_balances(f"avant versements (après T{CLOSING_END}) : soldes = scénario",
                       expected["before_payouts"]["balances"])

check_balances("fin de clôture : soldes = scénario", expected["after_closing"]["balances"])
is_(f"SELECT must_be_zero::text FROM ledger_invariant WHERE ledger_id = '{LEDGER}'", "'0'",
    "invariant : argent = droits")
is_(f"SELECT count(*)::int FROM party_position WHERE ledger_id = '{LEDGER}' AND net_claim <> 0",
    "0", "toutes les parties sont soldées")
for column, value in coverage.items():
    is_(f"SELECT {column} FROM issuance_coverage WHERE ledger_id = '{LEDGER}'", f"{value}::bigint",
        f"couverture de l'émission : {column}")
is_("SELECT count(*)::int FROM balance_drift", "0", "soldes en cache = recalcul")
is_("SELECT count(*)::int FROM hot_account_side_check", "0", "comptes chauds du bon côté")
# rejouer toutes les écritures du scénario ne crée rien (idempotence de bout en bout)
replayed = " ".join("PERFORM " + post_sql(tx)[7:] + ";" for tx in transactions if "via" not in tx)
out.append(f"DO $R$ BEGIN {replayed} END $R$;")
is_(f"SELECT count(*)::int FROM journal_transaction WHERE ledger_id = '{LEDGER}'",
    len(transactions), "rejeu complet du scénario : aucun doublon")
status("CLOSED")
is_(f"SELECT status FROM ledger WHERE id = '{LEDGER}'", "'LOCKED'",
    "scénario clos : grand livre verrouillé")
is_(f"SELECT bool_and(ok) FROM verify_ledger_seals('{LEDGER}')", "true", "scellement final vérifié")
is_(f"SELECT remaining FROM event_status_history WHERE event_id = '{EVENT}' "
    f"AND to_status = 'CLOSED'", "0::bigint", "aucun solde restant à la clôture")

hdr = ["-- Scénario de référence rejoué contre la base (pgTAP). Généré par gen_golden.py depuis "
       "scenario_reference.json.",
       "-- Lancer : pg_prove -d <base> scenario_reference_test.sql",
       "BEGIN;", "CREATE EXTENSION IF NOT EXISTS pgtap;", f"SELECT plan({n_tests});"]
open("scenario_reference_test.sql", "w").write(
    "\n".join(hdr + out + ["SELECT * FROM finish();", "ROLLBACK;"]) + "\n")
print("transactions", len(transactions), "tests", n_tests)
