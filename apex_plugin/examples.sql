--------------------------------------------------------------------------------
-- Chemica: storing structures so they can be found again.
--
-- The editor item can fill page items with the InChIKey and the calculated
-- properties (plug-in setting "Page Items to Fill"). Those go into ordinary
-- indexed columns, and then duplicate checks and property filters are plain SQL.
--
-- Nothing here is specific to Chemica except where the values come from.
-- Adapt names and data types to your application.
--------------------------------------------------------------------------------

-- 1. A table for structures ---------------------------------------------------

create table compounds
    ( id           number generated always as identity primary key
    , name         varchar2(200)
    , structure    clob            -- as drawn, the editor item's own value (MOL V3000)
    , smiles       varchar2(4000)  -- readable form, for export and display
    , inchikey     varchar2(27)    -- the key that says "same molecule"
    , formula      varchar2(100)
    , mol_weight   number
    , exact_mass   number
    , logp         number
    , tpsa         number
    , h_donors     number
    , h_acceptors  number
    , rot_bonds    number
    , net_charge   number
    , created_on   date default sysdate not null
    );

create index compounds_inchikey_ix on compounds (inchikey);
create index compounds_weight_ix   on compounds (mol_weight);

-- The first 14 characters of an InChIKey describe the skeleton: which atoms are
-- bonded to which. The rest describes stereochemistry, isotopes and charge.
-- A virtual column makes "the same compound, whatever its stereochemistry" indexable.
alter table compounds add
    ( skeleton varchar2(14) generated always as (substr(inchikey, 1, 14)) virtual );

create index compounds_skeleton_ix on compounds (skeleton);


-- 2. Set the editor item up ---------------------------------------------------
--
-- In Page Designer, on the structure item, set "Page Items to Fill" to:
--
--     P1_SMILES      = smiles
--     P1_INCHIKEY    = inchikey
--     P1_FORMULA     = formula
--     P1_MW          = molecularWeight
--     P1_EXACT_MASS  = exactMass
--     P1_LOGP        = logP
--     P1_TPSA        = tpsa
--     P1_DONORS      = hBondDonors
--     P1_ACCEPTORS   = hBondAcceptors
--     P1_ROT_BONDS   = rotatableBonds
--     P1_CHARGE      = charge
--
-- Make those page items hidden, with "Value Protected" off, and map them to the
-- columns in your Automatic Row Processing. They are filled when the drawing is
-- changed, not when a stored row is opened, so a row nobody edits keeps the
-- values it was loaded with.


-- 3. Numbers from page items --------------------------------------------------
--
-- The browser always writes a decimal point ("180.159"). If the application's
-- language uses a decimal comma, to_number() on that raises ORA-01722, so convert
-- through this function instead of calling to_number() directly.

create or replace function chemica_number
    ( p_value in varchar2
    ) return number
is
    -- The session's decimal separator: "1.5" or "1,5" depending on the language.
    c_separator constant varchar2(1) := substr(to_char(1.5, 'FM9D9'), 2, 1);
begin
    return to_number(replace(p_value, '.', c_separator) default null on conversion error);
end chemica_number;
/


-- 4. Is this structure already stored? ----------------------------------------
--
-- Page Designer > Validations > Type "PL/SQL Function (returning Error Text)",
-- on the structure item. The same molecule drawn in different ways, or stored as
-- SMILES, MOL or InChI, always gives the same InChIKey, which a text comparison
-- of the structure itself would not.

declare
    l_id    compounds.id%type;
    l_name  compounds.name%type;
begin
    if :P1_INCHIKEY is null then
        return null;   -- nothing drawn, or a reaction: not this validation's business
    end if;

    select id, name
      into l_id, l_name
      from compounds
     where inchikey = :P1_INCHIKEY
       and (:P1_ID is null or id <> to_number(:P1_ID))
       and rownum = 1;

    return 'This structure is already stored as "' || l_name || '" (id ' || l_id || ').';
exception
    when no_data_found then
        return null;   -- new structure
end;

-- The same, ignoring stereochemistry: finds the enantiomer and the racemate too.
-- Use it as a warning rather than a block, since those are different substances.
--
--     where skeleton = substr(:P1_INCHIKEY, 1, 14)


-- 5. Searching and filtering --------------------------------------------------

-- a) Find one structure. P2_INCHIKEY comes from a second Chemica item on the
--    search page, with "Page Items to Fill" set to "P2_INCHIKEY = inchikey".
select id, name, structure, formula, mol_weight
  from compounds
 where inchikey = :P2_INCHIKEY;

-- b) Filter by what the properties say. Each condition is skipped when its item
--    is empty, which is what an interactive report with filter items needs.
select id, name, structure, formula, mol_weight, logp, tpsa, h_donors, h_acceptors
  from compounds
 where (:P2_FORMULA     is null or formula      = :P2_FORMULA)  -- as written: C9H8ClNO4, not C9H8CLNO4
   and (:P2_MAX_WEIGHT  is null or mol_weight  <= chemica_number(:P2_MAX_WEIGHT))
   and (:P2_MIN_WEIGHT  is null or mol_weight  >= chemica_number(:P2_MIN_WEIGHT))
   and (:P2_MAX_LOGP    is null or logp        <= chemica_number(:P2_MAX_LOGP))
   and (:P2_MAX_TPSA    is null or tpsa        <= chemica_number(:P2_MAX_TPSA))
   and (:P2_CHARGED     is null or (:P2_CHARGED = 'Y' and net_charge <> 0)
                                 or (:P2_CHARGED = 'N' and net_charge  = 0))
 order by name;

-- c) Lipinski's rule of five: compounds likely to be taken as a tablet.
--    A rule of thumb for triage, not a decision.
select id, name, formula, mol_weight, logp, h_donors, h_acceptors
  from compounds
 where mol_weight  <= 500
   and logp        <= 5
   and h_donors    <= 5
   and h_acceptors <= 10
 order by mol_weight;

-- d) Duplicates already in the table, including ones entered in different formats.
select inchikey, count(*) as copies, listagg(name, ', ') within group (order by id) as entries
  from compounds
 where inchikey is not null
 group by inchikey
having count(*) > 1;


-- 6. Rows that are already in the table ---------------------------------------
--
-- Columns of existing rows stay empty until someone opens and edits the row:
-- the InChIKey and the properties are worked out by the engine in the browser,
-- so PL/SQL cannot fill them in. To fill them in bulk, either open each row once
-- in a page that holds the editor, or use a database cartridge such as Bingo.
--
-- Rows without a key are invisible to the duplicate check, so list them:
select id, name from compounds where inchikey is null order by id;
