-- The coach asked for the last 19 drills in the other coach's personal library to be deleted too (after seeing the list).
-- All had a pitch size; none has been run with GPS. The personal library is empty after this.
-- Soft delete: video clips (coach_media) are untouched and come back with the drill.
-- Undo: set deleted_at = null where deleted_at = '2026-12-17T15:00:00Z'.
update public.drill_library
set deleted_at = '2026-12-17T15:00:00Z'
where owner_type = 'coach'
  and owner_coach_id = 'ea7a371e-e4d7-46c7-aca7-5581c4cdc532'
  and deleted_at is null
  and id in (
    '33ea489e-38d6-4cd7-a650-0c2a99908002','1f4b8830-f029-4f11-bb5a-998c102c092d','f3519d03-d83a-46ee-b0f8-56b2ef9b078e',
    'b8f44e16-ddb5-435b-b5d1-4667ac94523f','b123db38-9a55-42fb-94f0-3e35d61490c1','52bea792-642a-4203-a1f8-dfa03bd75c8b',
    'b60e72f4-1052-43f4-8595-33391ebd764f','68a9094e-87ba-41e9-b397-4112f8e80b67','3b34fd55-75e6-4b43-86fb-2a2c40ef3326',
    '9dedba94-7936-42b5-bb76-62803dd17808','b2f55339-8c0d-4697-9ddc-caae7298c31e','72a74b51-f305-4715-90c4-5a8b7f7bac18',
    '9b87c75b-4e0b-4c7e-bac8-17ad5b6061f1','82e87b1f-d331-4558-872e-f7ba6010c8b1','fe1fbb04-d395-4f47-bc90-513f899f9dcf',
    '01cc0667-ae87-4751-899f-decd5beb19eb','8ed1d4c0-b812-483f-b4aa-9ae47096982c','99ea74dc-1efb-403e-a709-d764fc3fb439',
    '426d0887-15e6-442f-bb91-12d9388433a0');
