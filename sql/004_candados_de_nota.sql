-- 004_candados_de_nota.sql · Los mismos candados que ya tiene la ficha, para las notas
-- Salio de la segunda auditoria del 2026-12-23 (ESTADO.md, decision L99): la 003 ya estaba publicada y no se edita.
-- Una nota no se borra (se archiva), su version sube de uno en uno y no cambia de espacio.

CREATE TRIGGER tg_nota_version BEFORE UPDATE ON nota
WHEN NEW.version <> OLD.version + 1
BEGIN SELECT RAISE(ABORT, 'VERSION_INVALIDA'); END;

CREATE TRIGGER tg_nota_espacio BEFORE UPDATE OF espacio_id ON nota
WHEN NEW.espacio_id <> OLD.espacio_id
BEGIN SELECT RAISE(ABORT, 'ESPACIO_INMUTABLE'); END;

CREATE TRIGGER tg_nota_sin_borrado BEFORE DELETE ON nota
BEGIN SELECT RAISE(ABORT, 'NOTA_NO_SE_BORRA'); END;
