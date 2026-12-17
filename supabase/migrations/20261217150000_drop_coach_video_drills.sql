-- After seeing the list, the coach asked for the 15 drills restored in 20261217140000 to be deleted after all.
-- None has a pitch size and none has been run with GPS.
-- Soft delete: the video clips (coach_media) are untouched and come back with the drill.
-- Undo: set deleted_at = null where deleted_at = '2026-12-17T14:00:00Z'.
update public.drill_library
set deleted_at = '2026-12-17T14:00:00Z'
where owner_type = 'coach'
  and owner_coach_id = 'ea7a371e-e4d7-46c7-aca7-5581c4cdc532'
  and deleted_at is null
  and id in (
    '01f9692c-8eb1-463c-8b3c-0607f87a1d61','0aa60da6-991e-4d78-b396-5892e5d0baaf','48696834-4a09-4fe4-ab8e-7c9c46658e96',
    '9e8742af-f3a5-40f8-9ef3-6259583e9727','9b9cf28f-a09f-44fd-92bc-bf45d5383c07','df01e462-0d35-4201-8039-73e8225be5bd',
    '7c72204a-63f8-46cb-8d83-b3b1a3dac931','c5e6c135-6bef-4054-b089-80a81a9bdccf','d5ac6156-4668-4006-8e90-8a4245496400',
    '5d55b64a-9c65-492a-bc54-4505aebfb209','475daddd-845b-47db-9abc-8bc6ef020fcf','24c6262d-782e-41f4-88de-662c8f9280b8',
    'b99a03a1-9d17-41db-9844-7caed49e39f5','9b0838af-8d0b-4627-9254-8c66d44f191a','d4755ba4-62ca-4151-a3a2-c7e219793077');
