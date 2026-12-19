-- Prüft die Zugriffsregeln mit Testkonten. Läuft komplett in einer Transaktion und endet absichtlich
-- mit „TESTERGEBNIS“: dadurch wird alles zurückgerollt, die Datenbank bleibt unverändert.
do $t$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid();
  g uuid := gen_random_uuid(); s_a uuid := gen_random_uuid(); s_sarah uuid := gen_random_uuid(); s_b uuid := gen_random_uuid();
  e uuid := gen_random_uuid(); ser uuid := gen_random_uuid();
  tok text; n int; v jsonb; r text := '';
  procedure_ok boolean;
begin
  insert into auth.users (id, email, aud, role) values
    (a,'a@test.invalid','authenticated','authenticated'),
    (b,'b@test.invalid','authenticated','authenticated'),
    (c,'c@test.invalid','authenticated','authenticated');

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
  insert into public.profiles(id,name) values (a,'Jakob');
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text, true);
  insert into public.profiles(id,name) values (b,'Lena');
  perform set_config('request.jwt.claims', json_build_object('sub',c,'role','authenticated')::text, true);
  insert into public.profiles(id,name) values (c,'Fremd');
  select count(*) into n from public.profiles; r := r || E'\n1 Fremd sieht Profile (1 erwartet): ' || n;

  -- Freundschaft per Einladung
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
  insert into public.invites(kind) values ('friend') returning token into tok;
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text, true);
  perform public.accept_invite(tok);
  select count(*) into n from public.profiles; r := r || E'\n2 Lena sieht Profile nach Einladung (2): ' || n;
  begin perform public.accept_invite(tok); r := r || E'\n3 Code zweimal: FEHLER, ging durch';
  exception when others then r := r || E'\n3 Code zweimal abgelehnt: ok'; end;

  -- Partie
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
  insert into public.games(id,game_key) values (g,'kniffel');
  insert into public.seats(id,game_id,position,name,user_id) values
    (s_a,g,0,'Jakob',a),(s_sarah,g,1,'Sarah',null),(s_b,g,2,'Lena',b);
  begin insert into public.seats(game_id,position,name,user_id) values (g,3,'Fremd',c);
    r := r || E'\n4 Fremden eintragen: FEHLER, ging durch';
  exception when others then r := r || E'\n4 Fremden eintragen abgelehnt: ok'; end;
  insert into public.entries(id,game_id,seat_id,round,value) values (e,g,s_a,1,'12');

  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text, true);
  select count(*) into n from public.entries; r := r || E'\n5 Lena sieht Felder (1): ' || n;
  begin insert into public.entries(game_id,seat_id,round,value) values (g,s_b,1,'7');
    r := r || E'\n6 Lena trägt ohne Übernahme ein: FEHLER, ging durch';
  exception when others then r := r || E'\n6 Lena ohne Übernahme abgelehnt: ok'; end;
  perform public.take_over(g);
  insert into public.entries(game_id,seat_id,round,value) values (g,s_b,1,'7');
  r := r || E'\n7 Lena nach „Weiter eintragen“: ok';
  update public.entries set value='99', updated_at = now() - interval '1 hour' where id = e;
  select value into v from public.entries where id = e; r := r || E'\n8 Ältere Änderung verworfen (12): ' || v;

  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
  update public.entries set value='1' where id = e; get diagnostics n = row_count;
  r := r || E'\n9 Jakob ändert, obwohl Lena dran ist (0): ' || n;

  perform set_config('request.jwt.claims', json_build_object('sub',c,'role','authenticated')::text, true);
  select count(*) into n from public.games; r := r || E'\n10 Fremd sieht Partien (0): ' || n;

  -- Platz per QR-Code übernehmen
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text, true);
  insert into public.invites(kind,seat_id) values ('seat',s_sarah) returning token into tok;
  perform set_config('request.jwt.claims', json_build_object('sub',c,'role','authenticated')::text, true);
  perform public.accept_invite(tok);
  select count(*) into n from public.entries; r := r || E'\n11 Sarah sieht nach „Das bin ich“ Felder (2): ' || n;
  select count(*) into n from public.profiles; r := r || E'\n12 Sarah sieht Profile (3): ' || n;
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text, true);
  update public.seats set user_id = null, name = 'Sarah' where id = s_sarah;
  select count(*) into n from public.seats where id = s_sarah and user_id = c;
  r := r || E'\n29 Übernommener Platz bleibt beim Senden der Eintragenden (1): ' || n;

  -- Serie
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
  insert into public.series(id,name) values (ser,'Kniffel-Winter');
  insert into public.series_members(series_id,user_id) values (ser,a),(ser,b);
  begin insert into public.series_members(series_id,user_id) values (ser,c);
    r := r || E'\n13 Nicht-Freund in Serie: FEHLER, ging durch';
  exception when others then r := r || E'\n13 Nicht-Freund in Serie abgelehnt: ok'; end;
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text, true);
  select count(*) into n from public.series_members; r := r || E'\n14 Lena sieht Serienmitglieder (2): ' || n;
  -- So sendet die App: Serie, Mitglieder ohne Doppel, Partie mit series_id
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
  insert into public.series(id,name,kind,settings) values (ser,'Kniffel-Winter','tournament','{"event":{}}')
    on conflict (id) do update set name = excluded.name, kind = excluded.kind, settings = excluded.settings;
  insert into public.series_members(series_id,user_id) values (ser,a),(ser,b) on conflict do nothing;
  insert into public.games(id,game_key,series_id) values (gen_random_uuid(),'kniffel',ser);
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text, true);
  select count(*) into n from public.games where series_id = ser;
  r := r || E'\n30 Lena sieht die Partie der Serie (1): ' || n;
  select count(*) into n from public.series where id = ser and kind = 'tournament';
  r := r || E'\n31 Lena sieht das Turnier nach erneutem Senden (1): ' || n;


  -- Kurzer Code
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
  set local role authenticated;
  declare d uuid := gen_random_uuid(); sc text; begin
    reset role;
    insert into auth.users (id, email, aud, role) values (d,'d@test.invalid','authenticated','authenticated');
    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('sub',d,'role','authenticated')::text, true);
    insert into public.profiles(id,name) values (d,'Mia');
    perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
    insert into public.invites(kind) values ('friend') returning short_code into sc;
    r := r || E'\n17 Kurzer Code hat 7 Zeichen: ' || length(sc);
    perform set_config('request.jwt.claims', json_build_object('sub',d,'role','authenticated')::text, true);
    perform public.accept_invite(lower(substr(sc,1,3)) || ' ' || substr(sc,4));
    select count(*) into n from public.friends; r := r || E'\n18 Mia per Code „' || substr(sc,1,3) || ' ' || substr(sc,4) || '“ befreundet (1): ' || n;
    begin perform public.accept_invite('ZZZZZZZ'); r := r || E'\n19 Falscher Code: FEHLER, ging durch';
    exception when others then r := r || E'\n19 Falscher Code abgelehnt: ok'; end;

    -- Kennzahlen
    insert into public.profile_stats(user_id,period,performance,avg_place,game_shares,form)
      values (d,'all',1.3,1.9,'[{"game":"kniffel","share":0.4}]','[1.0,1.4]');
    perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
    select count(*) into n from public.profile_stats; r := r || E'\n20 Jakob sieht Kennzahlen von Freundin Mia (1): ' || n;
    begin insert into public.profile_stats(user_id,period) values (d,'30d'); r := r || E'\n21 Fremde Kennzahlen schreiben: FEHLER';
    exception when others then r := r || E'\n21 Fremde Kennzahlen schreiben abgelehnt: ok'; end;
    perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text, true);
    select count(*) into n from public.profile_stats; r := r || E'\n22 Lena (nicht befreundet mit Mia) sieht (0): ' || n;
    perform set_config('request.jwt.claims', json_build_object('sub',d,'role','authenticated')::text, true);
    update public.profiles set share_stats = false where id = d;
    perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
    select count(*) into n from public.profile_stats; r := r || E'\n23 Nach Ausschalten sieht Jakob (0): ' || n;
  end;

  -- Leitung abgeben
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text, true);
  begin perform public.hand_over_series(ser, b); r := r || E'\n24 Mitglied reißt Leitung an sich: FEHLER';
  exception when others then r := r || E'\n24 Mitglied kann Leitung nicht nehmen: ok'; end;
  begin update public.series set owner_id = b where id = ser; get diagnostics n = row_count;
    r := r || E'\n25 Mitglied ändert Leitung direkt (0): ' || n;
  exception when others then r := r || E'\n25 Mitglied ändert Leitung direkt abgelehnt: ok'; end;
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
  update public.series set kind='tournament', settings='{"groups":2}' where id = ser;
  perform public.hand_over_series(ser, b);
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text, true);
  update public.series set settings='{"groups":3}' where id = ser; get diagnostics n = row_count;
  r := r || E'\n26 Lena leitet und ändert Aufbau (1): ' || n;
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
  select count(*) into n from public.series; r := r || E'\n27 Jakob sieht das Turnier weiter (1): ' || n;
  update public.series set settings='{}' where id = ser; get diagnostics n = row_count;
  r := r || E'\n28 Jakob ändert Aufbau nicht mehr (0): ' || n;

  -- Konto löschen
  perform set_config('request.jwt.claims', json_build_object('sub',c,'role','authenticated')::text, true);
  perform public.delete_account();
  reset role;
  select count(*) into n from public.seats where id = s_sarah and user_id is null;
  r := r || E'\n15 Nach Löschen bleibt Platz Sarah ohne Konto (1): ' || n;

  -- anon
  set local role anon;
  begin select count(*) into n from public.games; r := r || E'\n16 Ohne Anmeldung: FEHLER, Zugriff';
  exception when others then r := r || E'\n16 Ohne Anmeldung kein Zugriff: ok'; end;
  reset role;

  raise exception 'TESTERGEBNIS%', r;
end $t$;
