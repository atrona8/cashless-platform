#!/bin/sh
# Enveloppe du serveur PostgreSQL : heure simulée par libfaketime, décalage relu à chaque lecture de l'heure.
export LD_PRELOAD=/usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1
export FAKETIME_TIMESTAMP_FILE=/horloge/decalage
export FAKETIME_NO_CACHE=1
export DONT_FAKE_MONOTONIC=1
exec /usr/lib/postgresql/17/bin/postgres "$@"
