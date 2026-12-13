-- CREATE THE PROCEDURE WITH QUOTED_IDENTIFIER ON; PROCEDURES CAPTURE IT AT CREATE TIME.
;SET QUOTED_IDENTIFIER ON
GO

-- CREATE A SHELL PROCEDURE IF NONE EXISTS.
;IF OBJECT_ID('mem.usp_ListPlanUsage', 'P') IS NULL
  EXEC ('CREATE PROCEDURE mem.usp_ListPlanUsage AS RETURN 0;')
GO

-- ALTER THE UPDATED PROCEDURE DEFINITION.
;ALTER PROCEDURE mem.usp_ListPlanUsage
(
	/*********************************************************************************************
	 PARAMETER NAME		DATATYPE		DEFAULT
	*********************************************************************************************/
	 @p_MaxPlans		INT				= 500
)
AS
BEGIN	-- PROCEDURE

	/********************************************************************************************
	*********************************************************************************************
		SCRIPT:		mem.usp_ListPlanUsage
		AUTHOR:		Scott Applefeld
		DATE:		December 12th, 2026
		VERSION:	v1.0
	*********************************************************************************************
		NOTES:		v1.0 - 12/12/2026 - SCOTT APPLEFELD
							Every plan's token use by model in one call: the metered
							turns of every sandbox whose plan path is not NULL and
							holds a character other than a space, summed by plan
							path and model, so a caller prices every plan without
							one call per plan. It answers the @p_MaxPlans plan paths
							with the newest end time, and of two paths with the same
							newest time the one that sorts first. A NULL
							@p_MaxPlans, or one under 1 or over 2,000, reads as 500.

							It filters on no sandbox, since a plan's turns run on
							every machine that worked on it, and it returns counts,
							the plan paths and model names they are grouped by and
							the first and last end times, and no other field of any
							turn. A count the engine reported none for adds nothing
							to its sum. Turns with no model form their own objects
							with model null, so the caller can count them. No index
							serves the plan path: the read runs about once in ten
							minutes on each machine, and an index on it would be
							paid on every turn's insert. The read runs at READ
							UNCOMMITTED, as usp_GetPlanUsage's does, so its sums
							can include the rows of an append batch not yet
							committed. Plan paths and model names that differ only
							in letter case or trailing spaces are summed as one,
							under the database's case-insensitive collation, as
							usp_GetPlanUsage's match is; the answer carries one of
							the spellings.

							Returns one row, one column [Json], a JSON object
							{plansLeftOut, rows}. plansLeftOut is the count of plan
							paths the bound left out. rows is an array of {planPath,
							model, turns, inputTokens, outputTokens, cacheReadTokens,
							cacheCreationTokens, firstEnded, lastEnded}, ordered by
							the path's newest end time, newest first, then by plan
							path, then by model. The two end times are in UTC. With
							no row it returns plansLeftOut 0 and an empty rows.
	*********************************************************************************************
	********************************************************************************************/

	/********************************************************************************************
		SET PROCESSING VARIABLES TO INCREASE SPEED AND DATA ACCESS.
	********************************************************************************************/
	;SET NOCOUNT ON
	;SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED

	/********************************************************************************************
		DECLARE VARIABLES FOR PROCESSING.
	********************************************************************************************/
	;DECLARE @DefaultMaxPlans	INT				= 500
			,@MaxPlansCeiling	INT				= 2000
			,@MaxPlans			INT				= NULL
			,@PlansLeftOut		INT				= 0
			,@Rows				NVARCHAR(MAX)	= NULL

	/* Serve a Missing or Out-of-Range Bound at the Default. */
	;SET @MaxPlans = CASE WHEN @p_MaxPlans BETWEEN 1 AND @MaxPlansCeiling THEN @p_MaxPlans ELSE @DefaultMaxPlans END

	/********************************************************************************************
		PICK THE NEWEST PLANS, SUM THEIR TURNS AND RETURN THEM.
	********************************************************************************************/
	;BEGIN TRY
		/* Count the Plan Paths the Bound Leaves Out. */
		;SELECT	@PlansLeftOut = COUNT(DISTINCT T.[PlanPath])
		FROM	mem.TurnMeter T
		WHERE	T.[PlanPath] IS NOT NULL
				AND T.[PlanPath] LIKE N'%[^ ]%'

		;SET @PlansLeftOut = CASE WHEN @PlansLeftOut > @MaxPlans THEN @PlansLeftOut - @MaxPlans ELSE 0 END

		/* Rank Each Plan Path by Its Newest End Time, Then by the Path, and Sum the Picked Ones by Model. */
		;WITH cteNewest AS (
			SELECT	 [PlanPath]		= T.[PlanPath]
					,[PlanRank]		= ROW_NUMBER() OVER (ORDER BY MAX(T.[EndedDt]) DESC, T.[PlanPath])
			FROM	mem.TurnMeter T
			WHERE	T.[PlanPath] IS NOT NULL
					AND T.[PlanPath] LIKE N'%[^ ]%'
			GROUP BY T.[PlanPath]
		)
		SELECT	@Rows = COALESCE((
			SELECT	 [planPath]				= N.[PlanPath]
					,[model]				= T.[Model]
					,[turns]				= COUNT(*)
					,[inputTokens]			= SUM(COALESCE(T.[InputTokens], 0))
					,[outputTokens]			= SUM(COALESCE(T.[OutputTokens], 0))
					,[cacheReadTokens]		= SUM(COALESCE(T.[CacheReadTokens], 0))
					,[cacheCreationTokens]	= SUM(COALESCE(T.[CacheCreationTokens], 0))
					,[firstEnded]			= SWITCHOFFSET(MIN(T.[EndedDt]), '+00:00')
					,[lastEnded]			= SWITCHOFFSET(MAX(T.[EndedDt]), '+00:00')
			FROM	mem.TurnMeter T
					INNER JOIN cteNewest N
						ON N.[PlanPath] = T.[PlanPath]
			WHERE	N.[PlanRank] <= @MaxPlans
			GROUP BY N.[PlanRank], N.[PlanPath], T.[Model]
			ORDER BY N.[PlanRank], T.[Model]
			FOR JSON PATH, INCLUDE_NULL_VALUES	), N'[]')

		/****************************************************************************************
			DATASET 1: THE PLANS LEFT OUT AND THE SUMS
		****************************************************************************************/
		;SELECT	[Json] = (	SELECT	 [plansLeftOut]	= @PlansLeftOut
									,[rows]			= JSON_QUERY(@Rows)
							FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES	)
	END TRY
	BEGIN CATCH
		/* Re-Raise so the Caller Never Reads an Empty List From a Failed Read. */
		;THROW
	END CATCH
END
GO
