-- Prints a value of any length, escaped. Escaping can make text up to six
-- times longer, hence the small chunks.
procedure print_escaped
    ( p_value     in clob
    , p_attribute in boolean
    )
is
    c_chunk constant pls_integer := 2000;
    l_pos   pls_integer          := 1;
    l_len   pls_integer          := nvl(sys.dbms_lob.getlength(p_value), 0);
    l_text  varchar2(32767);
begin
    while l_pos <= l_len loop
        l_text := sys.dbms_lob.substr(p_value, c_chunk, l_pos);
        if p_attribute then
            sys.htp.prn(apex_escape.html_attribute(l_text));
        else
            sys.htp.prn(apex_escape.html(l_text));
        end if;
        l_pos := l_pos + c_chunk;
    end loop;
end print_escaped;

procedure render
    ( p_item   in            apex_plugin.t_item
    , p_plugin in            apex_plugin.t_plugin
    , p_param  in            apex_plugin.t_item_render_param
    , p_result in out nocopy apex_plugin.t_item_render_result
    )
is
    l_base        varchar2(32767) := nvl(p_plugin.attribute_01, '/chemica/');
    l_format      varchar2(100)   := nvl(p_item.attribute_01, 'mol:V3');
    l_smiles_item varchar2(4000)  := p_item.attribute_02;
    l_height      pls_integer     := nvl(to_number(p_item.attribute_03 default null on conversion error), 500);
    l_check       varchar2(100)   := p_item.attribute_04;
    l_items       varchar2(32767) := p_item.attribute_05;
    l_toolbars    varchar2(100)   := nvl(p_item.attribute_06, 'standard');
    l_hide        varchar2(4000)  := p_item.attribute_07;
    l_id          varchar2(4000)  := apex_escape.html_attribute(p_item.name);
    -- The plug-in does not declare the "Session State Supports CLOB" standard
    -- attribute, so the item is a VARCHAR2 one and the whole value arrives here.
    -- t_item_render_param.clob_value is not read: it is absent on some APEX
    -- 24.1 instances, where naming it stops the plug-in compiling.
    l_value       clob            := to_clob(p_param.value);
begin
    if p_param.is_readonly or p_param.is_printer_friendly then
        -- Read only: a picture. The value is not submitted.
        sys.htp.prn('<span id="' || l_id || '_DISPLAY" class="chemica-image" data-width="400" data-height="' || least(l_height, 300)
            || '" data-base="' || apex_escape.html_attribute(l_base) || '" data-structure="');
        print_escaped(l_value, true);
        sys.htp.prn('"></span>');
        p_result.is_navigable := false;
        return;
    end if;

    -- The line break after the tag is required: browsers drop the first one,
    -- and MOL files start with a blank line that must survive.
    sys.htp.prn('<textarea id="' || l_id || '" name="' || apex_escape.html_attribute(apex_plugin.get_input_name_for_item)
        || '" class="chemica-value" style="display:none">' || chr(10));
    print_escaped(l_value, false);
    sys.htp.prn('</textarea><div id="' || l_id || '_EDITOR" class="chemica-editor" style="width:100%;height:' || l_height
        || 'px;border:1px solid #cad3dd"></div>');

    apex_javascript.add_onload_code
        ( p_code => 'chemicaApex.initItem('
              || apex_javascript.add_value(p_item.name, true)
              || '{'
              || apex_javascript.add_attribute('base', l_base)
              || apex_javascript.add_attribute('smilesItem', l_smiles_item)
              || apex_javascript.add_attribute('items', l_items)
              || apex_javascript.add_attribute('check', l_check)
              || apex_javascript.add_attribute('toolbars', l_toolbars)
              || apex_javascript.add_attribute('hiddenButtons', l_hide)
              || apex_javascript.add_attribute('format', l_format, false, false)
              || '});'
        );
    p_result.is_navigable := false;
end render;
