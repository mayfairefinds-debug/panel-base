-- The transition is complete. No permanent operator import endpoint remains.
drop function public.merchant_import_connection(uuid,text,text,text,text,text,text[],jsonb);
-- Defense in depth against accidentally persisting plaintext instead of an envelope.
alter table connector_private.credentials add constraint credential_envelope_shape check(
 envelope ?& array['version','iv','ciphertext']
 and jsonb_typeof(envelope->'version')='string' and jsonb_typeof(envelope->'iv')='string'
 and jsonb_typeof(envelope->'ciphertext')='string'
 and not envelope ?| array['accessToken','clientSecret','clientId','access_token','client_secret']
 and octet_length(envelope::text)<=50000
);
