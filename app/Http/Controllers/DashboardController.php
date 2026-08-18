<?php

namespace App\Http\Controllers;

use App\Events\SendHandShake;
use App\Events\SendMessage;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Dashboard');
    }

    public function meeting($id)
    {
        return Inertia::render('Meeting', compact('id'));
    }

    public function handshake(Request $request)
    {
        $validated = $request->validate([
            'reciver_id' => ['required', 'integer'],
            'data' => ['required', 'string'],
        ]);

        event(new SendHandShake((int) $validated['reciver_id'], (int) auth()->id(), $validated['data']));

        return response([
            "status" => true,
            "message" => "handshake send.."
        ]);
    }

    public function message(Request $request, $id)
    {
        $validated = $request->validate([
            'message' => ['required', 'string', 'max:1000'],
        ]);

        event(new SendMessage(
            (int) $id,
            (int) auth()->id(),
            (string) auth()->user()->name,
            trim($validated['message'])
        ));

        return response()->json([
            "status" => true,
            "message" => "message send.."
        ]);
    }
}
